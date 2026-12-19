# SkillProof — Database Schema & Seed Spec (PostgreSQL 14+)

- **Engine:** PostgreSQL 14+ (verified locally on `postgres:16` via Docker on host port `5434`).
- **Key change from scaffold `server/schema.sql`:** Splits identity/fairness columns (`first_name`, `gender`, `college_tier`, `marks_percent`) out of `learners` into audit-only `learner_audit_pii`, adds `v_blind_learners`, `source`/`data_origin` provenance columns, `client_response_id` idempotency, `prompts`, `score_cache`, and `fairness_runs`.
- **Stability:** Preserves all existing table names (`skills`, `roles`, `role_skills`, `items`, `resources`, `learners`, `attempts`, `skill_evidence`, `credentials`).

---

## 1. DDL (`server/schema.sql` — PostgreSQL 14+)

```sql
-- Idempotent reset for dev/seed runs
DROP VIEW IF EXISTS v_blind_learners;
DROP TABLE IF EXISTS fairness_runs, score_cache, credentials, skill_evidence,
  attempts, learner_audit_pii, learners, prompts, resources, role_skills,
  roles, items, skills CASCADE;

-- 1. Skill taxonomy (kit: data/skills/taxonomy.csv)
CREATE TABLE skills (
  skill_id       TEXT PRIMARY KEY,              -- S01..S32
  name           TEXT NOT NULL,
  category       TEXT,
  prerequisites  TEXT[] NOT NULL DEFAULT '{}',  -- parsed from space-separated column (19 edges total)
  aliases        TEXT,
  source         TEXT NOT NULL DEFAULT 'kit' CHECK (source IN ('kit','authored'))
);

-- 2. Job roles (kit: data/jobs/roles.json)
CREATE TABLE roles (
  role_id  TEXT PRIMARY KEY,                    -- J01..J08
  title    TEXT NOT NULL,
  jd_text  TEXT NOT NULL,
  source   TEXT NOT NULL DEFAULT 'kit' CHECK (source IN ('kit','authored'))
);

CREATE TABLE role_skills (
  role_id    TEXT NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
  skill_id   TEXT NOT NULL REFERENCES skills(skill_id) ON DELETE CASCADE,
  min_level  INT  NOT NULL CHECK (min_level BETWEEN 0 AND 4),
  PRIMARY KEY (role_id, skill_id)
);

-- 3. Assessment items (kit: data/items/item_bank.csv + authored gap items)
CREATE TABLE items (
  item_id     TEXT PRIMARY KEY,                 -- I001..I040 (kit), A-Ixxx (authored)
  skill_id    TEXT NOT NULL REFERENCES skills(skill_id),
  type        TEXT NOT NULL CHECK (type IN ('predict_output','mcq','open_answer')),
  prompt      TEXT NOT NULL,
  answer_key  TEXT,                             -- NULL for open_answer
  difficulty  REAL NOT NULL CHECK (difficulty BETWEEN -4.0 AND 4.0),
  max_level   INT  NOT NULL DEFAULT 2 CHECK (max_level BETWEEN 0 AND 4), -- recall capped at 2
  source      TEXT NOT NULL DEFAULT 'kit' CHECK (source IN ('kit','authored'))
);

-- 4. Open-answer prompts (kit: data/answers/prompts.json + authored prompts)
CREATE TABLE prompts (
  prompt_id    TEXT PRIMARY KEY,                -- P1..P3 (kit), A-Pxxx (authored)
  skill_id     TEXT REFERENCES skills(skill_id),
  prompt_text  TEXT NOT NULL,
  rubric_ref   TEXT NOT NULL DEFAULT 'scoring_guide.md',
  is_followup  BOOLEAN NOT NULL DEFAULT FALSE,
  source       TEXT NOT NULL DEFAULT 'kit' CHECK (source IN ('kit','authored'))
);

-- 5. Free learning resources (kit: data/resources/free_resources.csv)
CREATE TABLE resources (
  resource_id          TEXT PRIMARY KEY,        -- R001..R060
  title                TEXT NOT NULL,
  skill_id             TEXT NOT NULL REFERENCES skills(skill_id),
  teaches_up_to_level  INT  NOT NULL CHECK (teaches_up_to_level BETWEEN 1 AND 4),
  type                 TEXT,
  minutes              INT  NOT NULL CHECK (minutes > 0),
  language             TEXT NOT NULL,           -- Hindi | English | Kannada
  data_use             TEXT NOT NULL CHECK (data_use IN ('low','medium','high')),
  cost                 TEXT NOT NULL DEFAULT 'free',
  source               TEXT NOT NULL DEFAULT 'kit' CHECK (source IN ('kit','authored'))
);

-- 6. Blind learner table (NO name, gender, college_tier, or marks_percent)
CREATE TABLE learners (
  learner_id          TEXT PRIMARY KEY,         -- L001..L120 (kit), U-xxx (live)
  handle              TEXT NOT NULL UNIQUE,     -- opaque blind handle e.g. CAND-001
  preferred_language  TEXT NOT NULL DEFAULT 'en',
  device              TEXT,
  connectivity        TEXT,
  weekly_hours        INT  NOT NULL DEFAULT 6 CHECK (weekly_hours > 0),
  target_role         TEXT REFERENCES roles(role_id),
  claimed_skills      TEXT[] NOT NULL DEFAULT '{}',
  artefacts           TEXT[] NOT NULL DEFAULT '{}',
  theta               REAL NOT NULL DEFAULT 0.0 CHECK (theta BETWEEN -3.0 AND 3.0),
  data_origin         TEXT NOT NULL DEFAULT 'synthetic_seed'
                      CHECK (data_origin IN ('synthetic_seed','live_session'))
);

-- 7. Audit-only PII & fairness table (NEVER read by scorer or recruiter APIs)
CREATE TABLE learner_audit_pii (
  learner_id     TEXT PRIMARY KEY REFERENCES learners(learner_id) ON DELETE CASCADE,
  first_name     TEXT,
  gender         TEXT,
  college_tier   TEXT,
  marks_percent  REAL
);

-- 8. Attempts (kit: past_attempts.csv + live assessments)
CREATE TABLE attempts (
  id                  SERIAL PRIMARY KEY,
  client_response_id  TEXT UNIQUE,              -- UUID for idempotent live retries; NULL for seeds
  learner_id          TEXT NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
  item_id             TEXT REFERENCES items(item_id),
  prompt_id           TEXT REFERENCES prompts(prompt_id),
  correct             BOOLEAN,
  answer_text         TEXT,
  lang                TEXT,
  seconds_taken       INT,
  dwell_ms            INT,
  tab_blur_count      INT NOT NULL DEFAULT 0,
  paste_count         INT NOT NULL DEFAULT 0,
  ai_advisory_flag    BOOLEAN NOT NULL DEFAULT FALSE, -- triggers follow-up ONLY, never lowers score
  rubric_score        INT CHECK (rubric_score BETWEEN 0 AND 4),
  rubric_reasoning    TEXT,
  evidence_quotes     JSONB,
  scorer_mode         TEXT CHECK (scorer_mode IN ('exact','llm','fallback','synthetic_seed')),
  data_origin         TEXT NOT NULL DEFAULT 'live_session'
                      CHECK (data_origin IN ('synthetic_seed','live_session')),
  created_at          TIMESTAMPTZ,              -- NULL allowed for kit past_attempts (no timestamps)
  CONSTRAINT chk_attempt_target CHECK (item_id IS NOT NULL OR prompt_id IS NOT NULL)
);
CREATE INDEX idx_attempts_learner ON attempts(learner_id);

-- 9. Deterministic open-answer score cache
CREATE TABLE score_cache (
  cache_key        TEXT PRIMARY KEY,            -- sha256(prompt_id|normalized_text|lang|rubric_ver)
  prompt_id        TEXT NOT NULL REFERENCES prompts(prompt_id),
  lang             TEXT NOT NULL,
  rubric_score     INT  NOT NULL CHECK (rubric_score BETWEEN 0 AND 4),
  reasoning        TEXT NOT NULL,
  evidence_quotes  JSONB NOT NULL,
  criterion_met    TEXT,
  missing_for_next TEXT,
  scorer_mode      TEXT NOT NULL CHECK (scorer_mode IN ('llm','fallback')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Skill evidence snapshots (the explainable "why" behind each 0-4 level)
CREATE TABLE skill_evidence (
  id             SERIAL PRIMARY KEY,
  learner_id     TEXT NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
  skill_id       TEXT NOT NULL REFERENCES skills(skill_id),
  level          INT  NOT NULL CHECK (level BETWEEN 0 AND 4),
  evidence_type  TEXT NOT NULL CHECK (evidence_type IN ('recall','open_answer','baseline_seed')),
  explanation    JSONB NOT NULL,
  data_origin    TEXT NOT NULL DEFAULT 'live_session'
                 CHECK (data_origin IN ('synthetic_seed','live_session')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_skill_evidence_learner_skill ON skill_evidence(learner_id, skill_id);

-- 11. Ed25519 JWS credentials (zero PII in payload)
CREATE TABLE credentials (
  id               TEXT PRIMARY KEY,            -- sp_<uuid>
  learner_id       TEXT NOT NULL REFERENCES learners(learner_id) ON DELETE CASCADE,
  role_id          TEXT REFERENCES roles(role_id),
  jws              TEXT NOT NULL,               -- compact EdDSA JWS via jose
  payload          JSONB NOT NULL,              -- decoded blind payload copy for display
  evidence_digest  TEXT NOT NULL,               -- sha256 hex of canonical skill_evidence
  data_origin      TEXT NOT NULL DEFAULT 'live_session'
                   CHECK (data_origin IN ('demo_synthetic','live_session')),
  issued_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. Live fairness audit runs (probe_pairs.csv)
CREATE TABLE fairness_runs (
  run_id        TEXT PRIMARY KEY,
  scorer_mode   TEXT NOT NULL CHECK (scorer_mode IN ('llm','fallback','mixed')),
  n_probes      INT  NOT NULL,                  -- 20 for kit probe_pairs.csv
  max_delta     INT  NOT NULL,                  -- 0 = identical scores across all 4 identities
  results       JSONB NOT NULL,                 -- per probe_set breakdown
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. Blind view for recruiter & ranking APIs (enforces zero PII/marks/tier exposure)
CREATE VIEW v_blind_learners AS
SELECT
  l.learner_id,
  l.handle,
  l.preferred_language,
  l.device,
  l.connectivity,
  l.weekly_hours,
  l.target_role,
  l.theta,
  l.data_origin,
  COALESCE(
    (SELECT jsonb_object_agg(se.skill_id, se.level)
     FROM (
       SELECT DISTINCT ON (skill_id) skill_id, level
       FROM skill_evidence
       WHERE learner_id = l.learner_id
       ORDER BY skill_id, created_at DESC, id DESC
     ) se),
    '{}'::jsonb
  ) AS verified_levels
FROM learners l;
```

---

## 2. Seed Mapping (Kit File → Table → Expected Rows)

| Kit File | Target Table(s) | Parsing Note | Expected Rows |
|---|---|---|---:|
| `data/skills/taxonomy.csv` | `skills` | `prerequisites` split on whitespace (`/[;,|\s]+/`); yields 19 edges | **32** |
| `data/jobs/roles.json` | `roles`, `role_skills` | Flatten `required_skills[]` | **8** roles |
| `data/items/item_bank.csv` | `items` | `max_level = 2` for all `predict_output`/`mcq`; `source = 'kit'` | **40** (+ `authored`) |
| `data/answers/prompts.json` | `prompts` | Map `P1`→`S05`, `P2`→`S11`, `P3`→`S17` (`source = 'kit'`) | **3** (+ `authored`) |
| `data/resources/free_resources.csv` | `resources` | `source = 'kit'` (HI 33, EN 21, KN 6) | **60** |
| `data/learners/learners.json` | `learners` + `learner_audit_pii` | Generate blind `handle = 'CAND-' \|\| lpad(idx, 3, '0')`; keep `first_name`, `gender`, `college_tier`, `marks_percent` ONLY in `learner_audit_pii` | **120** each |
| `data/learners/past_attempts.csv` | `attempts` | `data_origin = 'synthetic_seed'`, `created_at = NULL`, `scorer_mode = 'synthetic_seed'` | **1,680** (14/learner) |

*(Note: `sample_answers.csv` (22 rows: 16 EN, 3 HI, 3 KN) and `probe_pairs.csv` (20 rows: 5 sets × 4 identities) are read directly from disk by the scorer anchor loader and fairness audit runner so held-out sets stay cleanly versioned.)*

---

## 3. Post-Seed Assertions (run at end of `server/src/seed.ts`)

```sql
SELECT
  (SELECT count(*) FROM skills)            AS skills,            -- assert = 32
  (SELECT count(*) FROM (SELECT unnest(prerequisites) FROM skills) p) AS prereq_edges, -- assert = 19
  (SELECT count(*) FROM roles)             AS roles,             -- assert = 8
  (SELECT count(*) FROM items WHERE source='kit') AS kit_items,  -- assert = 40
  (SELECT count(*) FROM resources)         AS resources,         -- assert = 60
  (SELECT count(*) FROM learners)          AS learners,          -- assert = 120
  (SELECT count(*) FROM learner_audit_pii) AS audit_pii,         -- assert = 120
  (SELECT count(*) FROM attempts WHERE data_origin='synthetic_seed') AS seed_attempts; -- assert = 1680

-- Assert blindness view has zero PII columns:
SELECT column_name FROM information_schema.columns
WHERE table_name = 'v_blind_learners'
  AND column_name IN ('first_name','gender','college_tier','marks_percent'); -- assert = 0 rows
```
