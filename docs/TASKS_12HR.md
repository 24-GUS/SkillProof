# SkillProof — 12-Hour Execution Plan (`def_main():`, CB26-034)

- **Team:** Jnanesh (backend lead: LLM scoring, crypto, repo/deploy), Sumangala (backend APIs, PostgreSQL, seeds, adaptive/roadmap logic), Akanksha (frontend lead), Shreedevi (frontend components, EN/KN/HI copy, QA, fairness verification, startup brief).
- **Pre-build status:** Repo extracted, `npm install` complete, Docker Postgres 16 running on `5434`, seed verified (`32` skills, `8` roles, `40` items, `120` learners, `1680` attempts, `60` resources), dev servers running (`api :4000`, `web :5173`).

---

## 1. Hour-by-Hour Plan

| Hour | Jnanesh (LLM / Crypto / Deploy) | Sumangala (DB / APIs / Adaptive / Roadmap) | Akanksha (Frontend Lead) | Shreedevi (Components / i18n / QA / Fairness / 1-Pager) |
|---|---|---|---|---|
| **H0–H1** | Verify `ANTHROPIC_API_KEY` & repo `.env` setup; install `jose`; draft `scoreOpenAnswer` interface + Zod schema | Update `server/schema.sql` (`learner_audit_pii`, `v_blind_learners`, `prompts`, `score_cache`, `fairness_runs`) + migrate `seed.ts` | Scaffold React + Tailwind layout, mobile-first 360px shell, bottom nav, route map | Author EN/KN/HI copy JSON keys; verify kit row counts & `sample_answers.csv` holdout split |
| **H1–H2** | Build `scoreOpenAnswer` with `scoring_guide.md`, `temperature=0`, few-shot anchors (EN/HI/KN), `score_cache`, 8s timeout | Add authored gap items/prompts (`source='authored'`) for core demo roles (`J01`, `J03`); run post-seed assertions | Build Assess screen shell (`predict_output`, short-answer recall, open-answer box, client signals) | Build reusable badges (`Kit`, `Authored`, `LLM`, `Fallback`, `Demo data`, `Fallback language`) |
| **H2–H3** | Build deterministic fallback scorer (EN/HI/KN keywords + reasoning markers); verify verbatim quote guard | Implement Rasch/IRT-lite `/api/assess/next` + idempotent `/api/assess/answer` (`clientResponseId`, Level 2 recall cap) | Wire Assess UI to `/api/assess/next` & `/api/assess/answer` with retry indicator & advisory follow-up prompt | Build Explainability Card component (`levels.md` 0–4, verbatim quotes, reasoning, scorer mode) |
| **H3–H4** | Migrate `credential.ts` to `jose` compact JWS (`EdDSA`) + `/.well-known/jwks.json` + evidence digest | Implement `GET /api/profile/:id` (with baseline vs live growth) + `GET /api/roadmap/:id` (topo sort + low-data + lang fallback) | Wire Profile & Gap Map screen; test mobile layout at 360px | Build Roadmap week-by-week card component with language-fallback badges; **prepare H4 smoke check** |
| **H4** | **CHECKPOINT H4 — Core loop works end-to-end:** seed assertions green, `scoreOpenAnswer` returns LLM or fallback JSON, JWS unit test green, Assess → Explain visible on `:5173`. | | | |
| **H4–H5** | Implement `POST /api/credentials`, `GET /api/verify/:id`, `POST /api/verify/raw` (stateless tamper check) | Implement `GET /api/recruiter/search` strictly over `v_blind_learners`; add `Q1`–`Q6` role/skill filter mappings | Build `/verify/:id` page with one-click Tamper Test editor | Translate remaining KN/HI strings for Assess, Roadmap, Verify, Recruiter, Fairness |
| **H5–H6** | Build `POST /api/fairness/run` + `GET /api/fairness/latest` calling `scoreOpenAnswer` on `probe_pairs.csv` (20 rows) | Run holdout check on `sample_answers.csv` (log `n` and exact agreement/MAE honestly) | Build `/recruiter` blind discovery view + Growth Timeline sparkline | Build `/fairness` audit table (`PR01`–`PR05`) + resource-language coverage chart |
| **H6–H7** | End-to-end security/blindness audit: grep API payloads for leaked `first_name`/`gender`/`college_tier`/`marks_percent` | Fix edge cases (empty prereqs, exhausted item bank, duplicate `clientResponseId` replay) | Polish mobile responsiveness, loading states, offline/error toasts | Execute full manual QA script (Section 2) on mobile viewport + EN/KN/HI toggle |
| **H7–H8** | Freeze MUSTs M1–M5; deploy backup/staging check or confirm clean local startup script | Optimize slow SQL queries & ensure `npm run db:seed` runs cleanly from scratch | Freeze UI layout for M1–M5; fix visual bugs from QA | Verify `STARTUP_1PAGE.md` numbers & run live Fairness Audit; **prepare H8 check** |
| **H8** | **CHECKPOINT H8 — All 5 MUSTs pass QA script.** Decide whether to start SHOULD items (`S1` PDF export → `S3` A/B toggle → `S2` voice → `S4` free-text query) or keep hardening. | | | |
| **H8–H9** | Implement `S3` demo-only compare endpoint (if H8 green) or harden LLM fallback reliability | Verify clean DB reset + re-seed timing; support any `S1`/`S4` backend tweak | Implement `S1` print stylesheet (PDF export) if H8 green; visual polish | Run tamper + blind + Kannada flow dry-run; log screenshots as demo backup |
| **H9–H10** | Run `npm test -w server` + `npm run typecheck`; freeze code at **H10** | Final check of seed counts & zero console errors on `:4000` | Final UI sanity check at 360px & desktop 1280px | Rehearse 3-min demo script twice with stopwatch; finalize talking points |
| **H10** | **CHECKPOINT H10 — Code freeze.** Only critical crash fixes allowed after H10. | | | |
| **H10–H12** | Standby for live demo & fallback toggle (`fallback` scorer + backup screenshots); Q&A prep | Q&A prep on IRT-lite, DB blindness, roadmap topo-sort | Live demo driver (backup) | Final timed dress rehearsal, QA sign-off, live presenter |

---

## 2. QA Script (Run at H7 & H10)

1. **Seed integrity:** Run `npm run db:seed` → confirms `32` skills, `19` prereq edges, `8` roles, `40` kit items, `60` resources, `120` learners, `120` `learner_audit_pii`, `1680` seed attempts.
2. **Recall cap:** Answer 3 `predict_output` items correctly → skill level MUST be `<= 2`, never `3` or `4`.
3. **Open-answer + explainability:** Answer `P1` in Kannada (from `sample_answers.csv` `A008`) → returns score + verbatim Kannada quote + `scorerMode` badge (`llm` or `fallback`).
4. **Idempotency:** Replay same `POST /api/assess/answer` with identical `clientResponseId` → `200`, `idempotentReplay: true`, row count unchanged.
5. **Advisory anti-cheat:** Paste a 120-char answer in `< 3s` → `aiAdvisoryFlag: true`, follow-up prompt shown, **score unchanged**.
6. **Language fallback:** Open roadmap for Kannada learner targeting `J01` → Kannada resource appears first; any non-Kannada resource shows explicit fallback badge.
7. **Credential + tamper:** Issue credential → `/verify/:id` shows `VALID`, zero PII, `Demo data` badge (for `L001`). Change one skill level in tamper box → `INVALID` (`signature_mismatch`).
8. **Blind recruiter:** Open `/recruiter`, inspect Network tab JSON → zero occurrences of `first_name`, `gender`, `college_tier`, `marks_percent`.
9. **Fairness audit:** Click **Run Live Probe Audit** → 5 sets × 4 identities (`n = 20`), `maxDelta = 0`, coverage matrix visible (HI 33, EN 21, KN 6, TE 0, MR 0), disclaimer present.
10. **Mobile 360px:** Verify no horizontal scroll on Assess, Gap Map, Verify, Recruiter, Fairness.

---

## 3. Timed 3-Minute Live Demo Script (No Slides)

| Time | Action (Screen) | What Presenter Says | Failure Fallback |
|---|---|---|---|
| **0:00–0:20** | Open `/assess` in **Kannada / English toggle** (`CAND-001`, Role `J01`) | "SkillProof proves what you can *do*, not where you studied. No college, no marks, works on low-end phones." | Keep browser pre-loaded on `/assess`. |
| **0:20–0:55** | Answer 2 adaptive items (1 right → harder, 1 wrong → easier), then submit `P1` in Kannada | "Difficulty adapts with Rasch/IRT-lite. Recall caps at Level 2—to reach Level 3 or 4 you must explain your thinking." | If LLM >8s, scorer auto-switches to `fallback` badge—point it out honestly as built-in resilience. |
| **0:55–1:25** | Show **Explainability Card** | "Here's *why* it awarded this level: rubric criterion, verbatim evidence quotes, scorer mode, and advisory anti-cheat never penalizes non-native writers." | Show pre-saved `skill_evidence` record on `/profile/L001`. |
| **1:25–1:50** | Click **Gap Map & Roadmap** | "Against Junior Dev (`J01`), gaps are ordered by prerequisite edges and packed into 6 hours/week—preferring low-data resources with explicit language fallback badges." | Switch to `/roadmap/L001?roleId=J01`. |
| **1:50–2:20** | Issue Credential → open **`/verify/:id`** → **Tamper Test** | "This Ed25519 JWS carries zero PII—only verified skills and an evidence digest. Flip one digit—signature fails immediately." | Use pre-issued `Demo data` credential URL. |
| **2:20–2:40** | Open **`/recruiter`** | "Recruiters see blind handles only—never college tier or marks—plus growth from baseline to live assessment." | Reload `/recruiter` cached query. |
| **2:40–3:00** | Open **`/fairness`** → click **Run Live Probe Audit** | "Same answer across Asha, Kunal, Imran, Neha—identical score (`maxDelta = 0`, `n = 20`). And we openly show dataset gaps like Kannada resources (`6/60`). Basic fairness check, not proof of unbiasedness." | Show latest saved `fairness_runs` snapshot from `GET /api/fairness/latest`. |
