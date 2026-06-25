# Progress

> Where the initiative stands. Tick tasks as completed; append a dated line to the
> log for every meaningful step. See [README.md](README.md) for the big picture.

## ▶ Resume here (next action)

**Building Accounts via subagent-driven execution (D9).** Code for T1–T7 done. Next:
**T9** (docs + master space), then a final whole-branch review. **T8 (ops) + T7 live
browser E2E are human-gated** — need Zack to set Supabase keys + dashboard config.
Working branch: `feature/user-accounts`. Suite: 205 passed, 2 pre-existing fails.

**Known pre-existing failures (NOT this initiative):** `tests/test_report_html.py::
test_renders_core_content` + `test_empty_report_renders_fallbacks` fail due to the
uncommitted `src/qa_agent/report/html.py` (earlier Coverage-Gaps removal work). Ignore
when reading suite output; baseline is "2 failed, rest pass".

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

- [x] T1 — Settings: `SUPABASE_JWT_SECRET` + demo-limit knobs (`0be2c6b`)
- [x] T2 — `verify_supabase_token()` JWT helper + `current_org`/`require_user` (`64ec5af`)
- [x] T3 — `current_org()` token path + `require_user()` tests (`6ebb687`)
- [x] T4 — `RateLimiter` (demo lane) (`d5721e7`)
- [x] T5 — pin PyJWT (`54d973d`)
- [x] T6 — wire auth + rate limit into the API; gate `/runs`, 429 demo `/run`
      (`d41026b` + `a22d7f0` review fixes). Both reviews passed; XFF security finding fixed.
- [x] T7 — `/config` endpoint (`90dd0d4`) + front-end auth UI (`17f1de5`); cookie-auth fix
      for EventSource/img/iframe (`0b13b6b` backend + `606c7bb` frontend, see D11).
      Code-reviewed; live browser E2E pending (human-gated).
- [ ] T8 — Supabase dashboard + Railway env (ops, human-gated)
- [ ] T9 — docs + master-space update

## Log

- **2026-06-25** — Brainstormed the PRD; decomposed into 3 sub-projects; chose to start with Accounts.
- **2026-06-25** — Accounts spec written + committed (`feature/user-accounts`).
- **2026-06-25** — Accounts plan written (9 TDD tasks) + committed.
- **2026-06-25** — Created this initiative context hub (4 files).
- **2026-06-25** — Found `playwright/` clone at repo root with official plan/generate/heal
  agents; recorded as the lead approach for sub-project 3 (CONTEXT.md, DECISIONS D10).
- **2026-06-25** — Built Accounts T1–T6 via specialist subagents (config→python-pro/general,
  auth→security-engineer, ratelimit→python-pro, deps→dependency-manager, api→fastapi-developer).
  T6 got full spec + code-quality review; a background security scan + the code reviewer both
  flagged leftmost-XFF spoofing → fixed to trust the rightmost (proxy-appended) hop with an
  anti-spoof test. Suite: 200 passed (+2 pre-existing report_html failures, unrelated).
