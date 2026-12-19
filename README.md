# SkillProof — CodeBharat 2026, PS3 "The Unproven Talent" (Team def_main())

Turns what a learner can *do* into signed, verifiable proof, and maps the shortest path to a job role.

## Run
```bash
cp .env.example .env
npm install
npm run db:up        # Postgres via docker (or point DATABASE_URL at your own)
npm run db:seed      # loads data/ (mock kit): skills, roles, items, learners, resources
npm run dev          # api :4000, web :5173
npm test -w server   # credential sign/verify tests
```

## Layout
- `server/` Express + TS + Postgres. `credential.ts` = Ed25519 signing, `schema.sql`, `seed.ts`
- `web/` React + Vite (PWA-ready, mobile-first)
- `data/` the organisers' mock kit (fictional data only)
- `docs/SCOPE_CHANGE.md` reasons for changing the Phase 1 commitments

## 12-hour plan (owners)
1. **Assessment engine** (adaptive item selection, rubric scorer w/ LLM) — Jnanesh
2. **Skill levels + explanations, gap map, roadmap** — Jnanesh / Sumangala
3. **Credential issue + /verify page** — Sumangala
4. **Learner UI, verify UI** — Akanksha
5. **Recruiter view, translations, demo script, 1-pager** — Shreedevi
6. **Fairness audit** (`data/fairness/probe_pairs.csv` through the scorer) — all
