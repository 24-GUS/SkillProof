# SkillProof — Scope Lock (CodeBharat 2026, Phase 2)

- **Team:** `def_main():` (`CB26-034`) — Jnanesh (backend lead: LLM scoring, crypto, repo/deploy), Sumangala (backend APIs, PostgreSQL, seeds, adaptive/roadmap logic), Akanksha (frontend lead), Shreedevi (frontend components, EN/KN/HI copy, QA, fairness verification, startup brief)
- **Problem Statement:** PS3 — *The Unproven Talent*
- **Product:** SkillProof — proof of what you can do, not where you studied.
- **Stack:** TypeScript, Node/Express, PostgreSQL 14+ (local Docker `postgres:16` on `5434:5432`), React + Vite + Tailwind (mobile-first, low-data).
- **Data Rule:** Synthetic data only (`data/` mock kit). Every team-authored item, prompt, or synthetic baseline row is tagged `source = 'authored'` or `source = 'synthetic_seed'` in PostgreSQL and badged in the UI.
- **Baseline Note:** `skillproof/docs/` previously contained only `SCOPE_CHANGE.md` (no prior `SCOPE_LOCK.md`, `PRD.md`, `ARCHITECTURE.md`, `DB_SCHEMA.md`, `API_CONTRACT.md`, `TASKS_12HR.md`, or `STARTUP_1PAGE.md`). This document locks Phase 2 scope and supersedes `SCOPE_CHANGE.md` where noted (specifically F3 AI-usage score).

---

## 1. Phase 1 → Phase 2 Reconciliation

| ID | Phase 1 Commitment | Phase 2 Status | Decision & Reason |
|---|---|---|---|
| F1 | Resume generation (Must) | **Pivoted** | Becomes a printable/PDF **export of the verified profile** (SHOULD). A resume is a self-reported claim, not observed evidence (`levels.md`). |
| F2 | Project scoring (Must) | **Pivoted** | Becomes a **project-ownership check** using kit prompt `P3` (*"Describe one project you built. What was YOUR part, and what went wrong?"*) plus adaptive follow-up questions. Self-reported projects alone cannot be verified. |
| F3 | AI-usage score (Should) | **Pivoted** | Becomes an **advisory flag only** (paste/timing/style anomaly signals) that triggers **extra follow-up questions** and **NEVER lowers a score**. Supersedes `SCOPE_CHANGE.md` (which marked F3 dropped): AI detectors carry known false-positive bias against non-native English writers. |
| F4 | Domain resume (Should) | **Pivoted** | Replaced by **role-based gap map + week-by-week roadmap** mapped to `roles.json` (`J01`–`J08`) and `free_resources.csv`. |
| F5 | Interview prep / mock interviews (Could) | **Dropped** | Out of PS3 scope; dilutes the 12-hour build. |
| F6 | Interview feedback / analytics (Could) | **Dropped** | Out of PS3 scope; not requested by PS3. |
| L1 | Non-English languages out of scope | **Reversed** | PS3 explicitly requires English plus Kannada/Hindi. UI supports EN/KN/HI; open-answer scorer accepts EN/KN/HI (rubric: *"score the thinking, not the language, accent or length"*). |
| M1 | Adaptive Rasch/IRT-lite assessment + explainable open-answer scorer + anti-cheat signals | **Added (MUST)** | Core PS3 requirement: reveals real skill rather than testing memory, with explainable 0–4 scoring and anti-cheat signals. |
| M2 | Role gap map + week-by-week roadmap | **Added (MUST)** | Core PS3 requirement: shortest path to a target job role (`J01`–`J08`) using low-data free resources. |
| M3 | Ed25519 JWS (`EdDSA`) signed credential + public `/verify` page + tamper test | **Added (MUST)** | Core PS3 requirement: portable, tamper-evident proof with no name/college/marks in payload. |
| M4 | Recruiter blind discovery + growth timeline | **Added (MUST)** | Enables employers to discover talent by verified skills only, viewing growth over time. |
| M5 | Blind scoring pipeline + live Fairness Audit | **Added (MUST)** | Core PS3 rule: bias handling via `probe_pairs.csv` and single identity-blind entry point. |

---

## 2. Final Feature Lock (MUST / SHOULD / COULD)

### MUST (Exactly 5 — Ship-Blockers)

| ID | Feature | Kit / Authored Source | Testable Demo Proof |
|---|---|---|---|
| **M1** | **Assess:** Adaptive Rasch/IRT-lite item engine + explainable multilingual open-answer scorer (`scoreOpenAnswer`) + anti-cheat signals (tab blur, paste event, dwell time, advisory AI-usage flag triggering follow-up only) | `item_bank.csv` (40) + `authored` items/prompts + `prompts.json` (`P1`–`P3`) + `sample_answers.csv` (22) + `scoring_guide.md` | Live learner completes 4–5 adaptive items (difficulty adjusts after right/wrong), answers `P1` in EN or KN, receives 0–4 level with verbatim evidence quotes, rubric rationale, and `mode: "llm" \| "fallback"`. Recall items never exceed Level 2. |
| **M2** | **Gap Map + Week-by-Week Roadmap:** Prerequisite-aware gap matrix vs target role (`J01`–`J08`), ordered by `taxonomy.csv` edges, scheduled to `weekly_hours`, preferring `low` data-use resources with language-fallback badges | `taxonomy.csv` (32 skills, 19 edges), `roles.json` (8), `free_resources.csv` (60) | Learner selects `J01` or `J03`, sees met/gap/prerequisite-blocked skills, and sees a week-by-week plan respecting `weekly_hours`. Kannada learner sees Kannada resource first, then English/Hindi fallback badge where Kannada is absent. |
| **M3** | **Signed Credential + Public Verify + Tamper Test:** Ed25519 JWS (`EdDSA`) via `jose`, public JWKS (`/.well-known/jwks.json`), SHA-256 evidence digest, stateless tamper-verify endpoint, no name/college/marks in payload; synthetic pool badged `Demo data` | `credentials` table + `skill_evidence` + `jose` Ed25519 keypair | Issue credential → open `/verify/:id` → shows `valid: true` with verified skills & evidence digest, zero PII. Flip 1 character in payload on verify page → shows `valid: false` immediately. |
| **M4** | **Recruiter Blind Discovery + Growth Timeline:** Recruiter reads ONLY `v_blind_learners` (no name, gender, college tier, or marks). Ranks by verified role match; shows growth timeline from baseline (`past_attempts.csv`, flagged `synthetic_seed`) to latest session | `v_blind_learners`, `roles.json`, `recruiter_queries.json` (`Q1`–`Q6`), `past_attempts.csv` (1,680) | Open `/recruiter` → filter by `J01` / `Q1` → returns ranked blind handles (e.g., `CAND-014`) with zero college/marks exposed, verified skill breakdown, and growth sparkline (`baseline → current`). |
| **M5** | **Blind Scoring Pipeline + Live Fairness Audit:** Runs `probe_pairs.csv` (5 sets × 4 identities = 20 rows) through `scoreOpenAnswer`; verifies identical score across identities within each set; displays **resource-language coverage** breakdown and `basic fairness check, not proof of unbiasedness` disclaimer | `probe_pairs.csv` (20), `free_resources.csv` (60), `learners.json` (120) | Open `/fairness` → click **Run Live Probe Audit** → shows 5 sets × 4 identities table with max score delta per set, `n = 20`, scorer mode, plus resource-language coverage chart (HI 33, EN 21, KN 6, TE 0, MR 0) vs learner demand (KN 39, HI 29, EN 27, TE 17, MR 8). |

### SHOULD (Build only after all 5 MUSTs pass H8)

| ID | Feature | Testable Demo Proof |
|---|---|---|
| **S1** | Verified Profile PDF export (`window.print()` print stylesheet) | Click **Export Verified Profile (PDF)** on `/profile/:id`; produces clean 1-page PDF with credential ID and verification URL. |
| **S2** | Voice answers (Web Speech API, graceful fallback on unsupported browsers) | Click mic icon on open-answer box, speak answer, transcript populates textarea; button hidden/disabled cleanly if unsupported. |
| **S3** | Naive-vs-Blind A/B ranking demo | Toggle on `/recruiter` compares ranking using `marks_percent` + `college_tier` (audit-only demo endpoint) vs blind verified-skill ranking, showing rank shifts. |
| **S4** | Free-text recruiter query parser (maps `Q1`–`Q6` text to skill filters) | Paste `Q1` text from `recruiter_queries.json`; UI extracts `S01`, `S05`, role match without requiring manual dropdown clicks. |

### COULD (Deferred beyond 12 hours unless spare time)

| ID | Feature | Why Deferred |
|---|---|---|
| **C1** | Telugu / Marathi UI localization | 25 learners speak TE/MR, but kit has 0 TE/MR resources and only 22 sample answers (EN/HI/KN). |
| **C2** | Auto-generated item variants per skill | Needs psychometric calibration beyond 12 hours. |
| **C3** | Institution / placement-cell dashboard | Not needed for core PS3 learner + recruiter loop. |
| **C4** | WhatsApp deep-link share | Trivial once M3 exists, low demo priority. |

---

## 3. Cut Order (if behind schedule at H8 or H10)

1. Drop **S4** (free-text recruiter query parser) — use structured role/skill filters (`Q1`–`Q6` preset chips).
2. Drop **S2** (Web Speech API voice input) — text input works reliably on patchy connections and headless browsers.
3. Drop **S3** (naive-vs-blind A/B toggle) — show blind view only plus fairness audit.
4. Drop **S1** (PDF export) — keep `/verify/:id` printable link.
5. **NEVER cut M1–M5.** If LLM API latency/quota fails, M1 and M5 switch automatically to the deterministic fallback scorer (clearly badged `fallback`).

---

## 4. Known Kit Gaps & Open Handling

| Gap (Verified Fact) | Impact | Our Open Handling |
|---|---|---|
| 22 of 32 skills have no item in `item_bank.csv` (40 items total: 25 `predict_output` on `S01`, 15 `mcq` covering 9 skills) | Cannot adaptively assess most roles (`J02`–`J08`) using kit alone | Author 1–2 concise items/prompts for missing core demo skills (SQL `S05`, Git `S04`, Debugging `S07`, Excel `S10`, Testing `S09`, Explaining `S17`, Troubleshooting `S23`, etc.), tagged `source = 'authored'` in DB and badged `Authored` in UI. |
| 15 `"mcq"` items have **no options** and `difficulty <= 0.3` | Cannot render as 4-option radio buttons without inventing distractors; recall ceiling | Render as **short-answer recall** (no invented options needed, matched against `answer_key`), OR add `authored` option sets later. Cap recall-item evidence strictly at **Level 2**. |
| `past_attempts.csv` (1,680 rows, 14/learner) has **no timestamps** | Cannot derive true historical growth dates from kit | Assign synthetic baseline timestamp (`seed_baseline`, tagged `synthetic_seed`) for the Growth Timeline and label it explicitly as baseline vs live attempt. |
| `sample_answers.csv` has **22 rows** (README says 24): 16 EN, 3 HI, 3 KN | Small validation set, uneven language balance | Hold out a stratified split for scorer check (`n` always reported); use remaining rows as few-shot anchors (including at least 1 HI and 1 KN). Disclose `n = 22` in Fairness UI. |
| `free_resources.csv` (60 rows): HI 33, EN 21, **KN 6, TE 0, MR 0** vs learner languages: **KN 39**, HI 29, EN 27, TE 17, MR 8 | Severe Kannada/Telugu/Marathi resource gap | Implement deterministic **language-fallback chain** (`preferred → English → Hindi`) with visible badge (e.g., `English fallback — no Kannada resource yet`). Surface coverage matrix on `/fairness`. |
| `learners.json` includes `college_tier`, `gender`, `marks_percent` | Risk of leaking bias into scoring or ranking | Isolate into `learner_audit_pii` table; create `v_blind_learners` view without those columns. Scorer accepts only `(promptId, answerText, lang)`. |
