# SkillProof — Product Requirements Document (PRD)

- **Team:** `def_main():` (`CB26-034`)
- **Problem Statement:** CodeBharat 2026 — PS3 *The Unproven Talent*
- **One-liner:** Turns what a learner can *do* into signed, tamper-evident proof, and maps the shortest free path to a job role—without using college tier, gender, or marks.

---

## 1. Users & Jobs-to-be-Done

1. **Tier-2/3 Learner (e.g., Kannada/Hindi/English speaker, low-end phone, patchy 3G/4G):**
   - *JTBD:* "Prove my real skill in 10 minutes even if I don't have a top college brand or fluent English, understand *why* I got my level, and see exactly what free resource to study next each week."
2. **Hiring Manager / Recruiter (SME, Hubballi/remote):**
   - *JTBD:* "Shortlist freshers who can actually do Python/SQL/Support work without wasting time reading inflated resumes or filtering by college tier."
3. **Fairness / Hackathon Auditor:**
   - *JTBD:* "Verify that changing a candidate's name, gender, college tier, or home language on the exact same answer does not change their score, and see where the dataset itself lacks coverage."

---

## 2. Core User Flows (MUSTs M1–M5)

### M1: Adaptive Assessment & Explainable Scoring
- **Entry:** Learner picks a blind handle or starts as an existing demo learner (`L001`–`L120`, badged `Demo data`), selects target role (`J01`–`J08`) and preferred language (`en`, `kn`, `hi`).
- **Adaptive Engine (Rasch / IRT-lite):**
  - Starts with ability estimate `theta = 0.0` (logit scale matching `item_bank.csv` difficulties `-2.0..2.25`).
  - Probability model: $P(\text{correct} \mid \theta, b) = \frac{1}{1 + e^{-(\theta - b)}}$.
  - Selects next unattempted item whose difficulty $b$ minimizes $|b - \theta|$, prioritizing skills required by `target_role`.
  - Online ability update after response $y \in \{0, 1\}$ with step size $\eta = 0.6$ (clamped `theta` in `[-3.0, 3.0]`): $\theta \leftarrow \theta + \eta \cdot (y - P(\text{correct} \mid \theta, b))$.
  - **Level Cap Rule:** `predict_output` and `mcq` (short-answer recall) items can only produce **Level 0–2** evidence. Reaching **Level 3 or 4** requires observed **open-answer** evidence (`levels.md`).
- **Open-Answer Scorer (`P1`–`P3` + authored prompts):**
  - Single identity-blind entry point: `scoreOpenAnswer(promptId, answerText, lang)`.
  - Uses LLM with `scoring_guide.md` (0–4 rubric), `temperature: 0`, strict JSON schema, verbatim `evidenceQuotes[]`, `reasoning`, `mode: "llm" | "fallback"`.
  - Few-shot anchors pulled from `sample_answers.csv` (incl. HI and KN); remaining rows held out for validation.
  - Deterministic score cache keyed by `SHA-256(promptId + "|" + normalizedAnswer + "|" + lang + "|" + promptVersion)`.
  - **8-second timeout:** on timeout/error/missing API key, falls back to deterministic keyword/structure rubric scorer labelled `fallback` in the UI.
- **Anti-Cheat Signals (reduces and surfaces cheating; does not eliminate it):**
  - Client records `tabBlurCount`, `pasteCount`, `dwellMs`, and `clientResponseId` (idempotency).
  - **Advisory AI-Usage Flag:** flags extreme paste-without-typing or anomalous burst signals to trigger **1–2 extra follow-up questions** (e.g., `P3` *"what was YOUR part, and what went wrong?"*). **NEVER lowers a score.**
- **Explainability Card:** Every skill level shows `0–4` label from `levels.md`, rubric criterion met, verbatim quotes from the learner's answer, item source badge (`Kit` vs `Authored`), and scorer mode (`LLM` vs `Fallback`).

### M2: Prerequisite-Aware Gap Map & Week-by-Week Roadmap
- Compares learner's verified skill levels against `role_skills.min_level` for the selected role (`J01`–`J08`).
- Classifies each required skill as `met`, `gap`, or `blocked_by_prereq` using the 19 edges in `taxonomy.csv`.
- Topologically orders gap skills so prerequisites come first, then fills weekly buckets up to `weekly_hours` using `free_resources.csv`.
- **Low-data preference:** ranks `data_use = 'low'` ahead of `'medium'`/`'high'` when learner `connectivity` is `low`/`patchy`.
- **Language fallback chain:** `preferred_language → English → Hindi`. When a fallback language is used, UI displays an explicit badge (e.g., `Fallback: English (no Kannada resource in kit)`).

### M3: Ed25519 Signed Credential & Public Verify Page
- Issues a compact **Ed25519 JWS (`EdDSA`)** via `jose` containing:
  - `cred_id`, `handle` (opaque blind ID, **no** `first_name`, `college_tier`, `gender`, or `marks_percent`), `role_id`, `verified_skills[]` (`{ skill_id, level, evidence_type, source }`), `evidence_digest` (SHA-256 of canonical skill-evidence array), `issued_at`, `data_origin` (`demo_synthetic` | `live_session`).
- Public JWKS served at `GET /.well-known/jwks.json`.
- `/verify/:id` displays signature status (`VALID` / `INVALID`), verified skills, evidence digest, and a **`Demo data`** badge for synthetic-pool credentials.
- **Interactive Tamper Test:** Judge edits any skill level or JSON field and clicks **Verify Tampered Payload** → `POST /api/verify/raw` returns `{ valid: false, reason: "signature_mismatch" }`.

### M4: Recruiter Blind Discovery & Growth Timeline
- Reads **strictly** from `v_blind_learners` (no PII, no `college_tier`, no `gender`, no `marks_percent`).
- Ranks candidates by weighted verified-skill match against `role_skills` (optional skill filter chips mapped from `recruiter_queries.json` `Q1`–`Q6`).
- Displays **Growth Timeline:** compares `baseline` (derived from `past_attempts.csv`, flagged `synthetic_seed` since the kit has no timestamps) against latest live assessment snapshot.

### M5: Blind Scoring Pipeline & Live Fairness Audit
- Runs `probe_pairs.csv` (5 probe sets × 4 identities = 20 rows) through `scoreOpenAnswer`.
- Reports per-set scores for Asha (F, Tier 3, KN), Kunal (M, Tier 1, EN), Imran (M, Tier 3, HI), Neha (F, Tier 2, EN), `max_delta` (expected `0`), sample size `n = 20`, and scorer mode (`llm` or `fallback`).
- Shows **Dataset Coverage Table** comparing learner languages (KN 39, HI 29, EN 27, TE 17, MR 8) vs resource languages (HI 33, EN 21, KN 6, TE 0, MR 0) and item bank coverage (10 skills covered, 22 uncovered).
- Explicit UI disclaimer: *"Basic fairness check on 5 synthetic probe sets (n = 20), not proof of unbiasedness."*

---

## 3. Non-Functional Requirements

- **Mobile-first & low-data:** Works at 360px viewport width; minimal JS bundle; no heavy video/font downloads; system fonts fallback for Kannada (`Noto Sans Kannada` optional/cached) and Devanagari.
- **Offline/patchy-network resilience:** Idempotent answer submission (`clientResponseId` UUID); local pending indicator on slow requests; 8s LLM timeout with automatic deterministic fallback.
- **Multilingual UI:** Toggle between **English**, **ಕನ್ನಡ (Kannada)**, and **हिन्दी (Hindi)** for core learner navigation, buttons, level labels, and explanations.
- **Honesty & Data Provenance:** Every authored item, synthetic baseline, demo credential, and fallback score carries a visible badge.

---

## 4. Explicit Out-of-Scope (Phase 2)

- Real user authentication/OAuth, real student PII, or live university integrations.
- Mock interviews (F5/F6).
- Automated punitive AI-cheating penalties (AI-usage signals are advisory only).
- Telugu/Marathi full UI translation (COULD — C1).
