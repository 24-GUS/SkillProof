# SkillProof — 1-Page Startup Brief (Section P)

- **Team:** `def_main():` (`CB26-034`) — Jnanesh, Sumangala, Akanksha, Shreedevi
- **Track:** CodeBharat 2026 — PS3 *The Unproven Talent*
- **Note on Honesty:** **Customer discovery interviews have NOT happened yet.** Every market, pricing, or adoption figure below is explicitly labelled **`(assumption)`**. Dataset figures from the organizers' mock kit are labelled **`(measured)`**.

---

## P1. Problem & Who Feels It Most
Freshers from Tier-2/3 colleges and regional-language backgrounds are screened out by college tier and degree marks before anyone checks whether they can actually do the job. Meanwhile, small tech/IT employers spend screening time on resumes that list self-claimed skills without proof.
- In the mock kit alone, `120` synthetic learners include `39` Kannada, `29` Hindi, `27` English, `17` Telugu, and `8` Marathi speakers `(measured)`, while free resources contain `33` Hindi, `21` English, `6` Kannada, `0` Telugu, and `0` Marathi items `(measured)`—highlighting both screening bias and regional-language resource gaps.

## P2. Solution (What Makes SkillProof Different)
SkillProof turns observed ability into portable, tamper-evident proof:
1. **Adaptive + Explainable Assessment:** Rasch/IRT-lite item selection paired with a multilingual open-answer scorer (EN/HI/KN) that quotes verbatim evidence from the learner's own answer and caps recall items at Level 2.
2. **Actionable Gap Map & Roadmap:** Prerequisite-aware week-by-week plan using free, low-data resources with explicit language-fallback badges.
3. **Zero-PII Signed Credentials:** Ed25519 JWS (`EdDSA`) credentials verified on a public `/verify/:id` page with a live tamper test.
4. **Blind Recruiter Discovery & Fairness Audit:** Recruiters read a blind DB view (no name, gender, college tier, or marks). Probe pairs verify scoring parity across identities (basic fairness check, not proof of unbiasedness).

## P3. Specific First Customer (Beachhead)
- **Target Buyer:** A **regional IT services / software SME in Hubballi–Dharwad or Bengaluru hiring 10–30 junior developers, QA testers, or support associates per year** `(assumption)` who does *not* have budget for campus drives at Tier-1 institutes.
- **User:** Final-year BCA/BSc/BE students from Tier-2/3 colleges comfortable in Kannada, Hindi, or English on mid/low-end Android phones.
- **Why they'd switch first:** They already test candidates ad-hoc with spreadsheets or manual interviews; a blind, pre-verified shortlist cuts screening time without risking brand-name bias `(assumption)`.

## P4. Business Model (Hypotheses to Test)
- **Learners:** Always free (assessment, gap map, roadmap, and signed credential).
- **Employers (SMEs):**
  - Free pilot: post 1 role, inspect up to 10 blind shortlists `(assumption)`.
  - Paid hypothesis: **₹2,500–₹5,000 per verified role shortlist** or **₹10,000/month per recruiter seat** for unlimited blind search & credential verification `(assumption)`.
- **Next Validation Test (Post-Hackathon Week 1–2):** Run 10 discovery calls with Hubballi/Bengaluru SME hiring managers and 20 usability tests with Tier-2/3 students `(assumption)`. Key question to kill or pivot: *Will a hiring manager invite a blind `CAND-xxx` handle to interview based solely on a verified SkillProof credential?*

## P5. Traction & Honest Status
- **Completed in 12h hackathon build:** Working prototype on mock kit (`32` skills, `8` roles, `40` kit items + authored gap items, `60` resources, `120` synthetic learners, `1,680` seed attempts `(measured)`).
- **Customer discovery:** **0 interviews conducted so far** (not yet started).
- **Fairness verification:** Basic check on `probe_pairs.csv` (`5` sets × `4` identities, `n = 20` `(measured)`); **not** proof of unbiasedness across real-world populations.
- **Anti-cheating:** Reduces and surfaces suspicious paste/timing signals via advisory follow-ups; does **not** eliminate cheating.

## P6. Why Now & Competitive Edge
- LLM scoring makes rubric-based open-answer evaluation affordable in Indian languages `(assumption)`, while Ed25519 JWS (`jose`) enables zero-infrastructure third-party verification.
- Unlike quiz platforms (memorization) or resume builders (unverified claims), SkillProof ties **evidence → level → roadmap → cryptographic proof → blind shortlist** in one low-data mobile loop.

## P7. Risks & Next 90 Days
1. **Employer trust in blind credentials** → Run 3 shadow pilots alongside existing interviews `(assumption)`.
2. **Kannada/Telugu/Marathi resource scarcity** (`6/60` KN, `0` TE/MR in kit `(measured)`) → Partner with open vernacular educators to fill gaps.
3. **LLM scorer drift / cost** → Keep deterministic score cache, few-shot anchors, and human spot-audit loop.
4. **Anti-cheat arms race** → Pair advisory follow-ups with brief live verification call for final hires.
