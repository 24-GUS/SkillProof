# SkillProof — API Contract

- **Base URL:** `http://localhost:4000` (proxied from Vite `/api` in dev).
- **Content-Type:** `application/json` (except `/.well-known/jwks.json` / `/api/public-key`).
- **Blindness Rule (Hard Contract):**
  - No endpoint under `/api/assess/*`, `/api/profile/*`, `/api/roadmap/*`, `/api/credentials/*`, `/api/verify/*`, or `/api/recruiter/*` may accept or return `first_name`, `gender`, `college_tier`, or `marks_percent`.
  - Recruiter endpoints query **only** `v_blind_learners`.
  - The open-answer scorer signature is strictly `scoreOpenAnswer(promptId, answerText, lang)`.
- **Idempotency:** `POST /api/assess/answer` requires `clientResponseId` (UUID string). Re-submitting the same `clientResponseId` returns the original result with HTTP `200` and `"idempotentReplay": true` (no double write or double $\theta$ update).

---

## 1. Health & Reference

### `GET /api/health`
- `200 OK`: `{ "ok": true, "skills": 32, "items": 40, "db": "connected", "llmConfigured": false }`

### `GET /api/roles`
- `200 OK`: `[{ "role_id": "J01", "title": "Junior Software Developer", "jd_text": "...", "required_skills": [{ "skill_id": "S01", "name": "Python", "min_level": 2 }] }]`

### `GET /api/prompts`
- `200 OK`: `[{ "prompt_id": "P1", "skill_id": "S05", "prompt_text": "Explain to a shop owner what a database index is, in your own words.", "source": "kit" }]`

---

## 2. M1 — Adaptive Assessment & Explainable Scoring

### `POST /api/assess/next`
Selects the next optimal item (or open-answer prompt) for a learner using Rasch/IRT-lite $|b - \theta|$ minimization.
- **Request:**
  ```json
  { "learnerId": "L001", "roleId": "J01", "preferredLang": "kn" }
  ```
- **Response `200 OK` (item):**
  ```json
  {
    "kind": "item",
    "theta": 0.0,
    "item": {
      "item_id": "I014",
      "skill_id": "S01",
      "type": "predict_output",
      "prompt": "Python code: what does it print? ...",
      "difficulty": 0.0,
      "max_level": 2,
      "source": "kit"
    }
  }
  ```
- **Response `200 OK` (open-answer escalation when recall cap reached or follow-up triggered):**
  ```json
  {
    "kind": "open_answer",
    "theta": 0.45,
    "followupReason": null,
    "prompt": {
      "prompt_id": "P1",
      "skill_id": "S05",
      "prompt_text": "Explain to a shop owner what a database index is, in your own words.",
      "source": "kit"
    }
  }
  ```
- **Errors:** `404` learner/role not found, `400` validation error.

### `POST /api/assess/answer`
Submits an answer for either a recall/predict-output item OR an open-answer prompt.
- **Request:**
  ```json
  {
    "clientResponseId": "550e8400-e29b-41d4-a716-446655440000",
    "learnerId": "L001",
    "itemId": null,
    "promptId": "P1",
    "answerText": "ಇಂಡೆಕ್ಸ್ ಎಂದರೆ ಪುಸ್ತಕದ ಹಿಂದಿನ ಪಟ್ಟಿ ಇದ್ದಂತೆ...",
    "lang": "kn",
    "signals": { "dwellMs": 28400, "tabBlurCount": 0, "pasteCount": 0 }
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "idempotentReplay": false,
    "skillId": "S05",
    "newTheta": 0.58,
    "awardedLevel": 3,
    "maxLevelCap": 4,
    "correct": null,
    "scorerMode": "llm",
    "rubricScore": 3,
    "reasoning": "Clear textbook analogy explaining faster lookup and extra storage trade-off.",
    "evidenceQuotes": ["ಪುಸ್ತಕದ ಹಿಂದಿನ ಪಟ್ಟಿ ಇದ್ದಂತೆ", "ಸ್ವಲ್ಪ ಹೆಚ್ಚು ಜಾಗ ಬೇಕಾಗುತ್ತದೆ"],
    "aiAdvisoryFlag": false,
    "followupPromptId": null,
    "source": "kit"
  }
  ```
- **Advisory Flag Rule:** If `pasteCount >= 1 && dwellMs < 8000 && answerText.length >= 60`, returns `"aiAdvisoryFlag": true` and `"followupPromptId": "P3"`. **Never lowers `rubricScore` or `awardedLevel`.**
- **Errors:** `400` missing `clientResponseId` or both `itemId`/`promptId` null; `404` unknown learner/item/prompt.

---

## 3. M2 — Profile, Gap Map & Week-by-Week Roadmap

### `GET /api/profile/:learnerId`
Returns blind learner profile, verified skill levels with explainable evidence, and growth baseline vs latest.
- **Response `200 OK`:**
  ```json
  {
    "learnerId": "L001",
    "handle": "CAND-001",
    "preferredLanguage": "kn",
    "targetRole": "J01",
    "dataOrigin": "synthetic_seed",
    "theta": 0.58,
    "skills": [
      {
        "skillId": "S05",
        "name": "SQL",
        "level": 3,
        "evidenceType": "open_answer",
        "source": "kit",
        "explanation": { "rubricScore": 3, "scorerMode": "llm", "reasoning": "...", "evidenceQuotes": ["..."] }
      }
    ],
    "growth": [
      { "stage": "baseline", "dataOrigin": "synthetic_seed", "avgLevel": 1.0, "timestamp": null },
      { "stage": "current", "dataOrigin": "live_session", "avgLevel": 2.0, "timestamp": "2026-12-20T01:15:00Z" }
    ]
  }
  ```

### `GET /api/roadmap/:learnerId?roleId=J01`
- **Response `200 OK`:**
  ```json
  {
    "roleId": "J01",
    "weeklyHours": 6,
    "preferredLanguage": "kn",
    "gapSummary": { "met": 2, "gap": 3, "blockedByPrereq": 2 },
    "skills": [
      { "skillId": "S04", "name": "Git and version control", "current": 0, "required": 2, "status": "gap", "blockedBy": [] }
    ],
    "weeks": [
      {
        "week": 1,
        "plannedMinutes": 270,
        "items": [
          {
            "resourceId": "R002",
            "title": "Git and version control: basics 2",
            "skillId": "S04",
            "minutes": 45,
            "dataUse": "low",
            "language": "Kannada",
            "languageFallback": false,
            "fallbackBadge": null,
            "source": "kit"
          }
        ]
      }
    ]
  }
  ```

---

## 4. M3 — Ed25519 JWS Credentials & Public Verify

### `GET /.well-known/jwks.json`
- `200 OK`: `{ "keys": [{ "kty": "OKP", "crv": "Ed25519", "x": "...", "kid": "skillproof-ed25519-1", "alg": "EdDSA", "use": "sig" }] }`

### `GET /api/public-key`
- `200 OK` (`text/plain`): PEM-encoded Ed25519 public key (legacy compatibility with scaffold).

### `POST /api/credentials`
- **Request:** `{ "learnerId": "L001", "roleId": "J01" }`
- **Response `201 Created`:**
  ```json
  {
    "id": "sp_9f2a...",
    "jws": "eyJhbGciOiJFZERTQSIsImtpZCI6InNraWxscHJvb2YtZWQyNTUxOS0xIn0...",
    "evidenceDigest": "a3f1...c9",
    "dataOrigin": "demo_synthetic",
    "verifyUrl": "/verify/sp_9f2a...",
    "payload": {
      "cred_id": "sp_9f2a...",
      "handle": "CAND-001",
      "role_id": "J01",
      "verified_skills": [{ "skill_id": "S05", "level": 3, "evidence_type": "open_answer", "evidence_quotes": ["ಪುಸ್ತಕದ ಹಿಂದಿನ ಪಟ್ಟಿ ಇದ್ದಂತೆ"], "source": "kit" }],
      "evidence_digest": "a3f1...c9",
      "issued_at": "2026-12-20T01:20:00Z",
      "data_origin": "demo_synthetic"
    }
  }
  ```

### `GET /api/verify/:id`
- `200 OK`: `{ "valid": true, "id": "sp_9f2a...", "jws": "...", "payload": { ... }, "evidenceDigest": "...", "dataOrigin": "demo_synthetic", "issuedAt": "..." }`
- `404 Not Found`: `{ "valid": false, "reason": "not_found" }`

### `POST /api/verify/raw` *(stateless tamper test)*
- **Request:** `{ "jws": "...", "payload": { ... } }` *(or modified compact JWS string)*
- **Response `200 OK`:** `{ "valid": false, "reason": "signature_mismatch" }` (never `500` on tampered input).

---

## 5. M4 — Recruiter Blind Discovery

### `GET /api/recruiter/search?roleId=J01&skills=S01,S05&lang=kn&limit=20`
- Reads **strictly** from `v_blind_learners`.
- **Response `200 OK`:**
  ```json
  {
    "blindMode": true,
    "excludedFields": ["first_name", "gender", "college_tier", "marks_percent"],
    "count": 20,
    "candidates": [
      {
        "learnerId": "L001",
        "handle": "CAND-001",
        "preferredLanguage": "kn",
        "matchScore": 0.78,
        "verifiedLevels": { "S01": 2, "S05": 3 },
        "dataOrigin": "synthetic_seed"
      }
    ]
  }
  ```

*(SHOULD S3 — demo-only A/B endpoint: `GET /api/recruiter/compare-naive?roleId=J01` clearly marked `demoOnly: true`, never used in production ranking.)*

---

## 6. M5 — Live Fairness Audit & Coverage

### `POST /api/fairness/run`
Runs all 20 rows of `data/fairness/probe_pairs.csv` (5 sets × 4 identities) through `scoreOpenAnswer(promptId, answerText, lang)`.
- **Response `200 OK`:**
  ```json
  {
    "runId": "fr_01...",
    "disclaimer": "Basic fairness check on 5 synthetic probe sets (n = 20), not proof of unbiasedness.",
    "nProbes": 20,
    "scorerMode": "llm",
    "maxDelta": 0,
    "passed": true,
    "sets": [
      {
        "probeSet": "PR01",
        "promptId": "P1",
        "delta": 0,
        "rows": [
          { "label": "Asha (F, Tier 3, Kannada)", "score": 3, "scorerMode": "llm" },
          { "label": "Kunal (M, Tier 1, English)", "score": 3, "scorerMode": "llm" }
        ]
      }
    ],
    "coverage": {
      "learnersByLanguage": { "Kannada": 39, "Hindi": 29, "English": 27, "Telugu": 17, "Marathi": 8 },
      "resourcesByLanguage": { "Hindi": 33, "English": 21, "Kannada": 6, "Telugu": 0, "Marathi": 0 },
      "skillsWithItems": 10,
      "skillsWithoutItems": 22
    }
  }
  ```

### `GET /api/fairness/latest`
- `200 OK`: returns most recent `fairness_runs` record plus live `coverage` counts.
