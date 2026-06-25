# Progress

> Where the initiative stands. Tick tasks as completed; append a dated line to the
> log for every meaningful step. See [README.md](README.md) for the big picture.

## ▶ Resume here (next action)

**Awaiting Zack's pick of execution mode (DECISIONS D9): subagent-driven vs inline
batch.** Once chosen, start Accounts **plan task T1** (Settings: `SUPABASE_JWT_SECRET`
+ demo-limit knobs). Working branch: `feature/user-accounts`.

## Current phase

**Sub-project 1 (User Accounts) — implementation not yet started.** Spec + plan
written, reviewed, committed on branch `feature/user-accounts`.

## Sub-project status

- [x] **1. User Accounts** — spec written
- [x] **1. User Accounts** — plan written
- [ ] **1. User Accounts** — built + tested + merged
- [ ] **2. Domain-Aware Memory** — spec
- [ ] **2. Domain-Aware Memory** — plan
- [ ] **2. Domain-Aware Memory** — built
- [ ] **3. Hybrid Execution** — de-risk spike (can the agent emit a replayable .spec.ts?)
- [ ] **3. Hybrid Execution** — spec
- [ ] **3. Hybrid Execution** — plan
- [ ] **3. Hybrid Execution** — built

## Accounts — task checklist (mirrors the plan)

Plan: [../../../docs/superpowers/plans/2026-06-25-user-accounts.md](../../../docs/superpowers/plans/2026-06-25-user-accounts.md)

- [ ] T1 — Settings: `SUPABASE_JWT_SECRET` + demo-limit knobs
- [ ] T2 — `verify_supabase_token()` JWT helper
- [ ] T3 — `current_org()` token path + `require_user()` tests
- [ ] T4 — `RateLimiter` (demo lane)
- [ ] T5 — pin PyJWT
- [ ] T6 — wire auth + rate limit into the API (gate `/runs`, 429 demo `/run`)
- [ ] T7 — front-end auth UI (front-end agent) + `/config` endpoint
- [ ] T8 — Supabase dashboard + Railway env (ops)
- [ ] T9 — docs + master-space update

## Log

- **2026-06-25** — Brainstormed the PRD; decomposed into 3 sub-projects; chose to start with Accounts.
- **2026-06-25** — Accounts spec written + committed (`feature/user-accounts`).
- **2026-06-25** — Accounts plan written (9 TDD tasks) + committed.
- **2026-06-25** — Created this initiative context hub (4 files).
- **2026-06-25** — Found `playwright/` clone at repo root with official plan/generate/heal
  agents; recorded as the lead approach for sub-project 3 (CONTEXT.md, DECISIONS D10).
