# SkillProof — System Architecture

- **Repo layout:** npm workspaces monorepo (`server/`, `web/`, `data/`, `docs/`).
- **Runtime:** Node.js + Express + TypeScript (`server`, `:4000`), PostgreSQL 16 (`docker-compose.yml`, host port `5434:5432` to avoid local `postgresql-x64-18` on `5432`), React + Vite + Tailwind (`web`, `:5173`).

---

## 1. High-Level Component Diagram

```mermaid
flowchart LR
  subgraph Client["web/ (React + Vite + Tailwind, Mobile-First)"]
    UI["Learner Flow / Assess / Roadmap"]
    Verify["Public /verify/:id + Tamper Test"]
    Rec["Recruiter Blind View"]
    Fair["Fairness Audit Dashboard"]
    I18N["EN / KN / HI Copy Store"]
  end

  subgraph API["server/ (Express + TypeScript)"]
    Routes["REST Routes (/api/*)"]
    Adaptive["Rasch / IRT-lite Engine"]
    Scorer["scoreOpenAnswer(promptId, answerText, lang)"]
    Fallback["Deterministic Fallback Scorer"]
    Cache["Score Cache (SHA-256 key)"]
    Roadmap["Topo-Sort Gap & Roadmap Planner"]
    Cred["Ed25519 JWS (jose) + JWKS"]
    Audit["Probe Pairs Runner"]
  end

  subgraph Data["PostgreSQL 14+ (Docker PG 16)"]
    Blind["v_blind_learners (NO PII/marks/tier)"]
    PII["learner_audit_pii (Audit-only table)"]
    Core["skills, roles, role_skills, items, resources"]
    Evidence["attempts, skill_evidence, credentials, score_cache"]
  end

  LLM["LLM API (temp=0, 8s timeout)"]

  UI --> Routes
  Verify --> Routes
  Rec --> Routes
  Fair --> Routes
  Routes --> Adaptive
  Routes --> Scorer
  Scorer --> Cache
  Scorer --> LLM
  LLM -. "timeout/err" .-> Fallback
  Routes --> Roadmap
  Routes --> Cred
  Routes --> Audit
  Audit --> Scorer
  Rec -. "STRICT READ" .-> Blind
  Adaptive --> Core
  Roadmap --> Core
  Cred --> Evidence
  Core --- Evidence
  PII -. "fairness audit join only" .-> Audit
```

---

## 2. Key Architectural Decisions & Invariants

### 2.1 Blindness Boundary (Hard Invariant)
- **Database separation:** `learners` stores only non-identifying attributes (`learner_id`, `handle`, `preferred_language`, `device`, `connectivity`, `weekly_hours`, `target_role`, `claimed_skills`, `artefacts`, `data_origin`). Sensitive/bias attributes (`first_name`, `gender`, `college_tier`, `marks_percent`) live exclusively in `learner_audit_pii`.
- **Recruiter view:** `v_blind_learners` exposes only `learners` columns plus computed verified-skill summaries. Recruiter endpoints **never** query `learner_audit_pii`.
- **Scorer signature:** `scoreOpenAnswer(promptId: string, answerText: string, lang: 'en' | 'hi' | 'kn')` accepts **no** learner ID, name, college tier, gender, or marks. Because the model never receives identity, identical answer text produces the same prompt hash and cache hit across all probe rows.

### 2.2 Open-Answer Scoring Pipeline
1. **Normalize & hash:** `cache_key = sha256(promptId + "|" + normalize(answerText) + "|" + lang + "|" + RUBRIC_VERSION)`.
2. **Cache lookup:** If found in `score_cache`, return immediately (guarantees determinism and zero redundant API cost on retries/probe pairs).
3. **LLM call (if `ANTHROPIC_API_KEY` set):**
   - System rubric = verbatim `data/answers/scoring_guide.md`.
   - Few-shot anchors = curated subset of `data/answers/sample_answers.csv` (includes EN, HI, and KN examples; remaining rows held out for validation).
   - `temperature = 0`, `AbortSignal.timeout(8000)`.
   - Strict Zod validation of JSON response: `{ score: 0..4, reasoning: string, evidence_quotes: string[], criterion_met: string, missing_for_next: string }`.
   - Verifies each `evidence_quote` is a verbatim substring (case-insensitive) of `answerText`; strips hallucinated quotes.
4. **Deterministic Fallback:** On timeout, network error, missing API key, or invalid JSON, runs a rule-based rubric scorer checking concept coverage, reasoning markers (`because`, `so`, `check`, `trade-off`, HI/KN equivalents), and example presence. Sets `scorer_mode = 'fallback'`.
5. **Store in `score_cache`** and return.

### 2.3 Adaptive Rasch / IRT-lite Engine
- Item difficulty $b \in [-2.0, 2.25]$ from `item_bank.csv` (plus authored items tagged `source = 'authored'`).
- Ability update: $P = 1 / (1 + e^{-(\theta - b)})$; $\theta' = \text{clamp}(\theta + 0.6 \cdot (y - P), -3, 3)$.
- Next-item selector: filters unattempted items for `target_role` skills (falls back to all skills if exhausted), picks $\arg\min |b - \theta|$.
- **Evidence-level cap:**
  - `predict_output` and `mcq` (short-answer recall) items map $\theta$ to **max Level 2** (`Working`).
  - **Level 3** (`Strong`) and **Level 4** (`Advanced`) can **only** be granted from observed open-answer rubric evidence (`scoring_guide.md` 3 or 4).

### 2.4 Anti-Cheat Architecture (Advisory, Not Punitive)
- Signals captured per attempt: `dwell_ms`, `tab_blur_count`, `paste_count`, `char_len`.
- Advisory flag triggers if `paste_count >= 1` AND `dwell_ms < 8000` on an open answer (`char_len >= 60`).
- **Action:** Schedules 1–2 extra follow-up questions (e.g., `P3` ownership check). **Never subtracts points.**
- Honest limitation: anti-cheat reduces and surfaces cheating; it does not eliminate it.

### 2.5 Ed25519 JWS Credentials (`jose`)
- **Migration note:** Existing `server/src/credential.ts` uses Node `crypto` raw Ed25519 signatures over canonical JSON. Upgrade to **`jose`** compact JWS (`alg: "EdDSA"`, `kid: "skillproof-ed25519-1"`) with public key exported as JWK at `GET /.well-known/jwks.json`.
- **Payload (zero PII):** `{ cred_id, handle, role_id, verified_skills, evidence_digest, issued_at, data_origin }`.
- `evidence_digest` = `sha256` hex of canonical JSON array of `skill_evidence` rows used to mint the credential.
- Tamper verification (`POST /api/verify/raw`) is stateless against the public key; modifying any byte invalidates the signature immediately.

### 2.6 Roadmap & Language Fallback
- Uses Kahn's topological sort over the 19 prerequisite edges in `taxonomy.csv` for all gap skills (`current_level < min_level`).
- Ranks candidate resources in `free_resources.csv` by:
  1. Language match: `preferred_language` → `English` → `Hindi` (tags `language_fallback = true` + `fallback_reason` if not preferred).
  2. Data use: prefers `low` when `connectivity ∈ {'low', 'patchy'}`.
  3. Level fit: `teaches_up_to_level >= current_level + 1`.
- Packs items sequentially into weekly buckets sized by `weekly_hours * 60` minutes.

### 2.7 Low-Data & Resilience
- `clientResponseId` UUID deduplicates retries on flaky networks via `UNIQUE` constraint on `attempts.client_response_id`.
- Root `.env` and `server/.env` both supported (`dotenv` loaded explicitly from root or `server/`).
- No third-party CDN video or heavy assets in critical path.
