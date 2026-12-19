# Startup 1-Page Brief — Team CB26-034 (`def_main():`)

- **Product:** **SkillProof** — *Proof of what you can do, not where you studied.*
- **Track:** CodeBharat 2026 — **PS3: The Unproven Talent**
- **Team:** `def_main():` (`CB26-034`) — Jnanesh, Sumangala, Akanksha, Shreedevi
- **Honesty Convention:** Every claim below is tagged **`(measured)`** (verified from the hackathon mock kit / live build), **`(observation)`** (direct campus experience, not yet a formal survey), or **`(assumption)`** (hypothesis to validate post-hackathon). **0 paying HR leads have been formally interviewed yet.**

---

## Section P — 1-Page Startup Brief

1. **Customer:** Mid-sized IT services & SaaS firms (50–250 employees) in Tier-2 hubs like Hubballi–Dharwad and Mangaluru hiring junior developers and QA engineers `(assumption: target beachhead ICP)`.
   - *End Users:* Final-year BCA/BSc/BE students from Tier-2/3 colleges using mid/low-end Android phones in Kannada, Hindi, or English.

2. **Proof of Problem:** Not yet formally interviewed paying HR leads **(0 interviews conducted)**; informed directly through Tier-3 campus placement cutoffs where capable builders are filtered out by ~75%ile marks criteria `(observation)`.
   - *Supporting kit signal:* In the PS3 mock kit, `120` synthetic learners include `39` Kannada, `29` Hindi, `27` English, `17` Telugu, and `8` Marathi speakers `(measured)`, while free resources contain `33` Hindi, `21` English, `6` Kannada, `0` Telugu, and `0` Marathi items `(measured)` — showing both screening bias and regional-language resource gaps.

3. **Solution in One Line:** Turns a learner's actual coding/reasoning ability into a tamper-proof, blind skill credential and generates their shortest free roadmap to job readiness.

4. **Why Now:** AI-generated resumes have broken traditional resume screening `(assumption: primary urgency driver for SMEs)`, while NEP/multilingual skilling pushes demand for vernacular, skill-first hiring. Meanwhile, multilingual LLM rubric evaluation `(assumption: cost/latency stays viable at SME scale)` and Ed25519 JWS (`EdDSA`) signing allow low-cost, zero-infrastructure verification.

5. **Pricing:** Free for learners (assessment, gap map, roadmap, and signed credential). **₹499 per verified shortlist pack** or **₹4,999/month SaaS** for recruiters `(assumption: replaces 10+ hours of manual screening per hire — willingness to pay not yet tested)`.

6. **First 10 Customers:** Pilot free with **3 college placement cells** (starting with **VCET Puttur**) to onboard learners, then pitch **10 local Karnataka tech SMEs** hiring freshers `(assumption: target conversion funnel, not signed LOIs)`.
   - *Validation Gate (Weeks 1–2 post-hackathon):* Run 10 HR discovery calls with Hubballi–Dharwad/Mangaluru SMEs. Kill/pivot test: *Will a hiring manager invite a blind `CAND-xxx` handle to interview based solely on a verified SkillProof credential?*

7. **Competitors & Edge:** **HackerRank / AMCAT** (English-only, expensive, test-heavy) and **LinkedIn** (self-claimed skills) `(assumption on competitor pricing/positioning)`. **Our edge:** vernacular **EN / KN / HI** evaluation, explainable **0–4 rubric scoring** with verbatim evidence quotes (recall capped at Level 2), prerequisite-aware free roadmaps with low-data prioritization and language-fallback badges, and **cryptographically signed Ed25519 blind proof** (`0 PII`).

8. **12-Month Plan** `(assumption — milestone targets, not forecasts)`:
   - **M1–3:** Pilot with **500 students & 5 SMEs** (validate shortlist-to-interview conversion and pricing).
   - **M4–6:** Add **GitHub repo verification + production voice assessment** (Web Speech API prototype already in build).
   - **M7–12:** Scale to **25 Karnataka colleges and 30 paying SMEs**; expand Kannada/Telugu/Marathi open resource partnerships.

9. **Biggest Risk:** Recruiters defaulting back to **college pedigree and marks** despite verified skill scores.
   - *Mitigation:* Run shadow pilots alongside existing interviews so SMEs can compare blind-shortlist quality directly `(assumption)`.
   - *Secondary risks:* Vernacular resource scarcity (`6/60` KN, `0/60` TE/MR `(measured)`), LLM scorer drift (mitigated with deterministic cache + fallback scorer + human spot-audit), and anti-cheat arms race (paste/blur/timing signals are advisory only and trigger follow-ups — they reduce, not eliminate, cheating).

---

## Honest Prototype Status `(measured)`

| Check | Current Evidence | Caveat |
|---|---|---|
| Mock Kit Coverage | `32` skills (`19` prereq edges across `14` skills), `8` roles (`J01`–`J08`), `40` kit items + `8` authored gap items (`A-I001`–`A-I008`), `3` open prompts (`P1`–`P3`), `60` resources, `120` learners, `1,680` seed attempts | Synthetic data only (`source = 'authored'` / `'synthetic_seed'` badged in DB & UI); `past_attempts.csv` has no timestamps |
| Rubric Validation | `sample_answers.csv` (`n = 22`: `16` EN, `3` HI, `3` KN; README states 24) | Small, English-skewed holdout set; human-rubric calibration shown live on `Fairness` tab |
| Fairness Audit | `probe_pairs.csv` (`5` sets `PR01`–`PR05` × `4` identities: Asha, Kunal, Imran, Neha; `n = 20`) | **Basic fairness check, not proof of unbiasedness** across real populations |
| Tamper-Proofing | Ed25519 JWS (`EdDSA` via `jose`), SHA-256 evidence digest, public `/verify/:id`, live tamper test & stateless verify | `0 PII` in payload (no name, gender, college tier, or marks) |

---

## Scope Lock Justification — Phase 1 → Phase 2 (PS3 Pivot)

Full reconciliation lives in [SCOPE_LOCK.md](./SCOPE_LOCK.md) (superseding [SCOPE_CHANGE.md](./SCOPE_CHANGE.md) on `F3`). Summary of decisions made after PS3 (*The Unproven Talent*) reveal:

| Phase 1 Commitment | Phase 2 Decision | Why (PS3 Alignment) |
|---|---|---|
| **F1** Resume generation (Must) | **Pivoted** → Verified-profile export (Should) | A resume is a self-reported claim, not observed evidence (`levels.md`). |
| **F2** Project scoring (Must) | **Pivoted** → Project-ownership check (`P3`) + adaptive follow-ups | Self-reported projects alone cannot be verified. |
| **F3** AI-usage score (Should) | **Pivoted** → Advisory signal only (never lowers score) | AI detectors carry false-positive bias against non-native English writers; triggers follow-up questions instead. |
| **F4** Domain resume (Should) | **Pivoted** → Role gap map + week-by-week roadmap | PS3 explicitly requires a gap map against a target job role (`J01`–`J08`). |
| **F5 / F6** Interview prep & analytics (Could) | **Dropped** | Out of PS3 scope; protects the 12-hour build. |
| **L1** English-only scope | **Reversed** → EN / KN / HI UI & open-answer scoring | PS3 explicitly mandates regional-language access; rubric scores *thinking, not language/accent/length*. |
| *(New)* **M1–M5** (5 Ship-Blockers) | **Added (Must)** | Adaptive IRT-lite + explainable scorer (`M1`), roadmap (`M2`), Ed25519 credential & tamper test (`M3`), blind recruiter view + growth timeline (`M4`), fairness probe audit (`M5`). |

---

## 3-Minute Zero-Slide Live Demo Script (Click-by-Click)

**Pre-flight (before timer starts — 30 sec):**
- Open the running web app (desktop browser or mobile viewport, width ~390–720px).
- Confirm header status pill shows **`Rubric Engine: Live LLM`** (if quota/network drops, it automatically displays **`Rubric Engine: Deterministic`** — continue seamlessly and disclose the fallback mode).
- Confirm starting state: tab = **`Assess`**, language = **`EN`**, Learner = **`L001`**, Role = **`J01 · Junior Software Developer`**.
- Optional backup: have a second tab ready on `Fairness` if venue Wi-Fi is slow. No slides, no PDFs — live app only.

| Time | Screen / Action (Exact Click) | What Judges See | Exact Spoken Line (≤2 sentences) |
|---|---|---|---|
| **0:00–0:20** | Stay on **`Assess`** tab. Point to tagline, `EN / ಕನ್ನಡ / हिन्दी` switcher, and `Rubric Engine` badge. | Mobile-first, low-data UI with live engine transparency. | *"I'm team `def_main()` (`CB26-034`). Capable Tier-2/3 builders get screened out by marks and English-only resumes — SkillProof turns what you can actually do into tamper-proof, blind proof in 3 minutes."* |
| **0:20–0:55** | 1. Keep Learner **`L001`**, Role **`J01 · Junior Software Developer`**.<br>2. Click **`Start Assessment`**.<br>3. Type the Python output / recall answer (or intentionally answer wrong on the next item) → click **`Submit Answer`**.<br>4. Point to **`Adaptive θ`**, **`capped at L2 (recall)`** badge, and **`source: kit / authored`**. | Adaptive Rasch/IRT-lite difficulty adjusts; recall items cannot exceed Level 2; provenance is badged. | *"First, we adapt item difficulty to the learner's live `θ` — and notice recall questions are strictly capped at Level 2. You cannot memorize your way to Level 3 or 4."* |
| **0:55–1:30** | 1. Click **`Try Open Explanation (EN / ಕನ್ನಡ / हिन्दी)`** (`P1`: explain database index to a shop owner).<br>2. Click **`Load Sample Answer (ಕನ್ನಡ)`** (switches UI to Kannada and loads kit answer `A008` — or note **`Speak Answer (Mic)`** works in Chrome/Edge).<br>3. Click **`Submit Answer`**.<br>4. Wait for score card; point to **0–4 level**, **`scorer:`** badge, **`Evidence quotes:`** (verbatim), and **`Signals: blurs=…, pastes=… (advisory only)`**.<br>5. Click **`EN`** in header to switch labels back to English for judges. | Multilingual open-answer scoring in Kannada with verbatim quotes and non-punitive anti-cheat signals. | *"To unlock Level 3–4, the learner explains in their own words — here in Kannada. The rubric grades thinking, quotes their exact words as evidence, and paste/blur signals stay advisory only so non-native writers are never penalized."* |
| **1:30–1:50** | 1. Click **`Roadmap`** tab.<br>2. Point to **`Met` / `Gap` / `Blocked`**, **`Budget: Xh/week · Low-data prioritized`**, **`Week 1`…**, and any yellow **language-fallback badge**. | Prerequisite-ordered gap map & low-data weekly plan for `J01` in the learner's language. | *"Every gap maps straight to the shortest prerequisite-ordered weekly plan using free, low-data resources. When Kannada resources don't exist — only 6 of 60 in the kit — we explicitly show a language-fallback badge."* |
| **1:50–2:20** | 1. Click **`Assess`** tab → click **`Issue Credential`** (auto-navigates to **`Verify`** tab).<br>2. Point to **`✓ Ed25519 Signature Valid — Tamper-Free Credential`**, **`Blind Handle: CAND-xxx`**, **`Zero PII included`**, **`SHA-256`** digest, and scannable **QR code**.<br>3. Click **`Simulate Tamper`** → turns red: **`✕ Signature Invalid — Payload Tampered`** (`POST /api/credentials/verify-raw`).<br>4. Click **`Restore Valid Signature`** (optional: mention **`Download Signed Proof (.jws.json)`** & **`Verify External JWS (Stateless)`**). | Cryptographic Ed25519 JWS (`EdDSA`) credential with zero PII and instant live tamper detection. | *"One click signs the verified skills with Ed25519 — zero name, college tier, or marks in the payload, just a blind handle and QR code. Flip a single character and verification fails instantly, completely stateless."* |
| **2:20–2:40** | 1. Click **`Recruiter`** tab.<br>2. Point to **`0 PII · No college / marks / gender`** badge.<br>3. Click preset **`Q1`** (Hubballi/remote Python + SQL fresher, no college preference) — or **`Q2`** (Hindi/Kannada data analyst).<br>4. Click the top **`CAND-xxx`** card to expand **`Skill Growth Timeline`**. | Ranked blind shortlist read exclusively from `v_blind_learners`, with baseline-vs-live growth (`synthetic_seed` labelled). | *"On the recruiter side, employers query only a blind database view — no college, marks, or gender exist here. Clicking a candidate shows verified growth from synthetic baseline to today's live session."* |
| **2:40–3:00** | 1. Click **`Fairness`** tab.<br>2. Click **`Run Live Probe Audit (n=20)`**.<br>3. Point to **`PASSED · maxDelta = 0`**, the 5-row **Asha / Kunal / Imran / Neha** table, the **disclaimer**, **Human-Rubric Calibration**, and **Dataset Language & Item Coverage** (`KN 39 vs 6`, `TE 17 vs 0`, `MR 8 vs 0`). | Live parity test on identical answers across identities + honest disclosure of dataset limitations. | *"Finally, our fairness check runs identical answers across Asha, Kunal, Imran, and Neha — `maxDelta = 0`, though we clearly label it a basic check, not proof of unbiasedness. Zero HR interviews yet; next we pilot free with VCET Puttur and Hubballi–Mangaluru SMEs."* |

### Emergency Fallback Rules (During Demo)
- **LLM API slow / offline:** Header badge flips to `Rubric Engine: Deterministic`. Say: *"We're running our deterministic fallback scorer right now — every score and quote still works offline, and the badge discloses it honestly."*
- **Kannada voice demo requested:** Click **`Speak Answer (Mic)`** (only in Chrome/Edge; cleanly disabled elsewhere). If mic permission or venue noise blocks it, click **`Load Sample Answer (ಕನ್ನಡ)`**.
- **If `Issue Credential` lags:** Paste a pre-issued `sp_...` credential ID into **`Verify`** tab and click **`Verify`**.
