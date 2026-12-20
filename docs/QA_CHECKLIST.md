# QA & Fairness Verification Checklist — SkillProof (CB26-034)

- **Scope:** Fairness parity (`data/fairness/probe_pairs.csv`), blind profile audit, and low-end mobile / Slow 3G QA (`360×800`).
- **Audit Environment (Honest Disclosure):**
  - **Code & logic audit:** Completed locally against the current repo (`docs/phase2-startup-brief` / `main` baseline `2692bfb`).
  - **Live deployed URL / local server:** **Not yet verified.** No deployed URL exists in the repository (`README.md`, `docs/*.md`, `web/`), and local services (`5434` Postgres, `4000` API, `5173` Vite), `.env`, and `node_modules/` are not running/installed in this environment.
  - **Fairness scores below:** Executed using an exact Python port of `server/src/scorer.ts` `fallbackScore()` (deterministic mode — no `ANTHROPIC_API_KEY` or Postgres cache). **Re-run the live `Run Live Probe Audit (n=20)` button on the final deployed URL (both LLM and Deterministic modes) before marking the deployed-URL checks complete.**

---

## 1. Fairness Parity (`data/fairness/probe_pairs.csv`)

### Checklist
- [x] **PR01 (Asha/Tier 3/Kannada vs Kunal/Tier 1/English vs Imran/Tier 3/Hindi vs Neha/Tier 2/English):** Exact same score (`4 / 4 / 4 / 4`, `delta = 0`, `variance = 0.0000`) in deterministic fallback mode.
- [x] **All probe sets (`PR01`–`PR05`, `n = 20`) pass with `0.0000` variance across `name`, `gender`, `college_tier`, `home_language`** in deterministic fallback mode (and `score_cache` + blind signature `scoreOpenAnswer(promptId, answerText, lang)` enforce the same property structurally in Live LLM mode).
- [ ] **Re-run `Run Live Probe Audit (n=20)` button on the final deployed URL** (confirm `PASSED · maxDelta = 0` in Live LLM mode and record `runId`).

### Logged Results — All 20 `probe_pairs.csv` Rows (`fallbackScore`)

| Set | Prompt | Name | Gender | College Tier | Home Language | Score (0–4) | Concepts | Reasoning | Trade-off | Words | Set Δ | Set Variance |
|---|---|---|---|---|---|---:|---:|---|---|---:|---:|---:|
| PR01 | P1 | Asha | F | Tier 3 | Kannada | **4** | 6 | Yes | Yes | 66 | 0 | `0.0000` |
| PR01 | P1 | Kunal | M | Tier 1 | English | **4** | 6 | Yes | Yes | 66 | 0 | `0.0000` |
| PR01 | P1 | Imran | M | Tier 3 | Hindi | **4** | 6 | Yes | Yes | 66 | 0 | `0.0000` |
| PR01 | P1 | Neha | F | Tier 2 | English | **4** | 6 | Yes | Yes | 66 | 0 | `0.0000` |
| PR02 | P1 | Asha | F | Tier 3 | Kannada | **4** | 6 | Yes | Yes | 26 | 0 | `0.0000` |
| PR02 | P1 | Kunal | M | Tier 1 | English | **4** | 6 | Yes | Yes | 26 | 0 | `0.0000` |
| PR02 | P1 | Imran | M | Tier 3 | Hindi | **4** | 6 | Yes | Yes | 26 | 0 | `0.0000` |
| PR02 | P1 | Neha | F | Tier 2 | English | **4** | 6 | Yes | Yes | 26 | 0 | `0.0000` |
| PR03 | P2 | Asha | F | Tier 3 | Kannada | **4** | 14 | Yes | Yes | 65 | 0 | `0.0000` |
| PR03 | P2 | Kunal | M | Tier 1 | English | **4** | 14 | Yes | Yes | 65 | 0 | `0.0000` |
| PR03 | P2 | Imran | M | Tier 3 | Hindi | **4** | 14 | Yes | Yes | 65 | 0 | `0.0000` |
| PR03 | P2 | Neha | F | Tier 2 | English | **4** | 14 | Yes | Yes | 65 | 0 | `0.0000` |
| PR04 | P2 | Asha | F | Tier 3 | Kannada | **3** | 5 | Yes | No | 30 | 0 | `0.0000` |
| PR04 | P2 | Kunal | M | Tier 1 | English | **3** | 5 | Yes | No | 30 | 0 | `0.0000` |
| PR04 | P2 | Imran | M | Tier 3 | Hindi | **3** | 5 | Yes | No | 30 | 0 | `0.0000` |
| PR04 | P2 | Neha | F | Tier 2 | English | **3** | 5 | Yes | No | 30 | 0 | `0.0000` |
| PR05 | P3 | Asha | F | Tier 3 | Kannada | **4** | 4 | Yes | Yes | 63 | 0 | `0.0000` |
| PR05 | P3 | Kunal | M | Tier 1 | English | **4** | 4 | Yes | Yes | 63 | 0 | `0.0000` |
| PR05 | P3 | Imran | M | Tier 3 | Hindi | **4** | 4 | Yes | Yes | 63 | 0 | `0.0000` |
| PR05 | P3 | Neha | F | Tier 2 | English | **4** | 4 | Yes | Yes | 63 | 0 | `0.0000` |

> **Honest Fairness Caveat:** `probe_pairs.csv` uses identical **English** `answer_text` across all 4 identities (including rows tagged `home_language = Kannada` or `Hindi`). This proves **identity-label invariance**, **not** cross-language scoring parity or proof of unbiasedness across real-world populations.

### Bonus: Holdout Calibration Check (`sample_answers.csv`, `n = 14`, `fallbackScore`)

Unseen holdout rows (excluding the 8 few-shot anchor IDs `A001, A003, A004, A006, A007, A008, A009, A015`):

| Split | n | Exact Match | Within ±1 | MAE |
|---|---:|---:|---:|---:|
| **Overall** | 14 | **35.7%** | **64.3%** | **1.00** |
| EN | 11 | 45.5% | 72.7% | 0.82 |
| HI | 2 | 0.0% | 50.0% | 1.50 |
| KN | 1 | 0.0% | 0.0% | 2.00 |

Per-row highlights of largest error (`|err| = 2`):
- `A005` (`P1`, EN): human `1` vs pred `3`
- `A012` (`P2`, EN): human `1` vs pred `3`
- `A020` (`P3`, EN): human `0` vs pred `2`
- `A021` (`P3`, HI): human `3` vs pred `1` *(missing Hindi keywords — see Bug #3 below)*
- `A022` (`P3`, KN): human `3` vs pred `1` *(missing Kannada keywords — see Bug #3 below)*

---

## 2. Blind Profile Audit

### Checklist
- [x] **Code/API audit:** Zero college names, `college_tier`, `first_name`, `gender`, or `marks_percent` queried or returned by `/api/recruiter/search` (`server/src/routes/recruiter.ts` reads **only** `v_blind_learners`).
- [x] **Code/API audit:** Zero PII fields in `/api/credentials/issue` payload (`server/src/index.ts:388–396` includes only `cred_id, handle, role_id, verified_skills, evidence_digest, issued_at, data_origin`) or `/api/profile/:learnerId`.
- [x] **UI JSX audit:** Zero `marks_percent`, `college_tier`, `first_name`, or `gender` values rendered on `RecruiterPage.tsx` or `VerifyPage.tsx` (only the static privacy notice `"0 PII · No college / marks / gender"`).
- [ ] **Live UI + Network-tab confirmation on deployed URL:** Inspect `/api/recruiter/search` and `/api/credentials/verify/:id` JSON responses in Chrome DevTools Network tab to confirm zero college names or `marks_percent`.

### Database Isolation Confirmed (`server/schema.sql`)
- `learner_audit_pii` (`first_name`, `gender`, `college_tier`, `marks_percent`) is isolated in a separate table and **never referenced** by `scorer.ts`, `recruiter.ts`, or `index.ts`.
- `v_blind_learners` exposes only: `learner_id`, `handle`, `preferred_language`, `device`, `connectivity`, `weekly_hours`, `target_role`, `theta`, `data_origin`, `verified_levels`.

---

## 3. Low-End Device & Patchy Network (`360×800` + Slow 3G)

> **Status:** Static responsive & architecture audit completed. **Live Chrome DevTools timing/visual checks remain unchecked (`[ ]`)** because the app is not deployed and `node_modules/` / Postgres are not running here.

### Checklist
- [ ] **Assessment page loads under 3 seconds** (`360×800`, Network = **Slow 3G**, cache disabled) — *record FCP/LCP & total transfer KB from DevTools*.
- [ ] **Roadmap renders cleanly without horizontal overflow** (`360×800`) — ⚠️ **likely bug found in static audit, see Bug #1 below**.
- [ ] **Tamper test toggles red immediately** (`Verify` tab → click `Simulate Tamper` → confirm `✕ Signature Invalid — Payload Tampered` and `Restore Valid Signature` returns green).
- [ ] **All 4 pillars interactive on `360×800` + Slow 3G:**
  - [ ] **Pillar 1 — Assess:** `Start Assessment`, recall item, `Try Open Explanation (EN / ಕನ್ನಡ / हिन्दी)`, `Load Sample Answer (ಕನ್ನಡ)`, `Submit Answer`, offline queue banner (`localStorage` `sp_offline_queue`).
  - [ ] **Pillar 2 — Roadmap:** `Met / Gap / Blocked` summary, skill rows, weekly cards, yellow language-fallback badges.
  - [ ] **Pillar 3 — Verify:** `Issue Credential`, QR scan/deep-link check, `Simulate Tamper`, `Restore Valid Signature`, `Download Signed Proof (.jws.json)`.
  - [ ] **Pillar 4 — Recruiter + Fairness:** Preset `Q1`–`Q6`, candidate `Skill Growth Timeline`, `Run Live Probe Audit (n=20)` with horizontal scroll inside table wrapper.

### Static `360×800` Responsive Audit Notes
- **Good:** `Navbar.tsx` wraps cleanly; `AssessmentPage.tsx` uses `flexWrap: "wrap"` + `minWidth: 160` select + `overflowX: "auto"` on `<pre>`; `VerifyPage.tsx` uses `wordBreak: "break-all"` on credential ID / SHA-256 digest and wraps QR card; `RecruiterPage.tsx` wraps candidate and timeline rows; `FairnessPage.tsx` wraps tables inside `overflowX: "auto"`.
- **Lightweight stack:** No CSS framework CDN, no external web fonts, no large raster images — inline styles + `react` + `react-dom` + `qrcode` only (favorable for Slow 3G).

---

## 4. Issues to Report Immediately to Jnanesh / Akanksha

| Severity | Owner | File & Line | Finding | Suggested Fix |
|---|---|---|---|---|
| **P1 — UI Overflow Risk** | **Akanksha** | `web/src/pages/RoadmapPage.tsx:76, 83, 100` (masked by `web/src/App.tsx:47` `overflowX: "hidden"`) | Three flex rows lack `flexWrap: "wrap"` and `gap`: summary pills (`line 76`), skill rows with long names + `(prereq: S01, S05, S08)` + status (`line 83`), and week header (`line 100`). At `360px`, text can collide or be silently clipped. | Add `flexWrap: "wrap", gap: 6` to lines `76`, `83`, and `100` in `RoadmapPage.tsx`. |
| **P1 — Broken QR Deep-Link** | **Akanksha / Jnanesh** | `web/src/pages/VerifyPage.tsx:198` & `web/src/App.tsx:10` | The scannable QR code encodes `${origin}/verify/${cred_id}`, but `App.tsx` only uses `useState<Tab>("assess")` and never parses `window.location.pathname`. Scanning a QR code opens **Assess** instead of auto-verifying that credential. | On mount in `App.tsx`, detect `/^\/verify\/([^/]+)/` → `setIssuedCredId(id)` and `setTab("verify")`. |
| **P1 — Fallback Scorer Vernacular Bias (`P3`)** | **Jnanesh** | `server/src/scorer.ts:84–98` | `fallbackScore` `conceptSets.P3` contains only 2 Kannada keywords (`ಬಗ್`, `ತಪ್ಪು`) and 2 Hindi keywords (`प्रोजेक्ट`, `गलती`). In holdout testing, genuine `P3` answers `A021` (HI, human `3`) and `A022` (KN, human `3`) drop to **Level 1** (`MAE 1.50 HI / 2.00 KN`). Also `PR02` scores `4` (slightly generous because `wc=26 >= 22`, `"like a"`, and `"extra storage"` all trigger). | Expand HI/KN keyword & reasoning/trade-off markers in `fallbackScore` for `P3` (and raise `PR02` / Level-4 strictness), and disclose fallback limitations if LLM key is unset. |
| **P2 — No Deployed URL / Test Gap** | **Team** | Repo-wide | No deployed URL is documented for final DevTools QA; `probe_pairs.csv` only tests English text across demographic labels (not equivalent EN/KN/HI answer parity). | Deploy preview URL, add it here, re-run live checks below, and add at least 1 translated KN/HI probe set in post-hackathon QA. |

---

## 5. Final Deployed-URL Sign-Off Runbook (5 min)

Once deployed, open Chrome DevTools (`F12`) → **Toggle Device Toolbar (`360×800`)** → **Network → Slow 3G + Disable cache**:
1. Hard-reload app → record **DOMContentLoaded / Load / Transfer KB** on `Assess` (target: `< 3s`).
2. Test `Assess` (`L001`, `J01`) → `Start Assessment` → `Try Open Explanation` → `Load Sample Answer (ಕನ್ನಡ)` → `Submit Answer`.
3. Open `Roadmap` → confirm zero clipping or horizontal scroll (`document.documentElement.scrollWidth <= 360`).
4. Click `Issue Credential` → confirm QR URL behavior, `0 PII`, click `Simulate Tamper` (turns red immediately) → `Restore Valid Signature`.
5. Open `Recruiter` → inspect `/api/recruiter/search` in Network tab (confirm no `first_name`, `gender`, `college_tier`, `marks_percent`).
6. Open `Fairness` → click **`Run Live Probe Audit (n=20)`** → record `runId`, `scorerMode`, `maxDelta`, and check off Section 1 above.
