# Progress

> Where the initiative stands. Tick tasks as completed; append a dated line to the
> log for every meaningful step. See [README.md](README.md) for the big picture.

## ▶ Resume here (next action)

**Accounts merged to main.** **Domain-Aware Memory CODE-COMPLETE** on `feature/domain-memory`;
Supabase migration `20260625140000_features.sql` applied to live project. Then sub-project 3
(Hybrid Execution): de-risk spike (can the agent emit a replayable .spec.ts?) → spec → plan → build.

**Done in T8 ops:** local `.env` populated from Railway (URL/anon/service-role); Supabase
Auth `uri_allow_list` + `site_url` set (localhost + Railway); confirmed Railway prod has
`SUPABASE_URL` and needs **no new env** (JWKS, no `SUPABASE_JWT_SECRET`). Backend E2E with a
real ES256 token: `/runs` → 200 (Bearer + cookie), 401 (anon + garbage). See
[[jwks-es256-not-hs256]].
Suite: 206 passed, 2 pre-existing `report_html` fails (unrelated uncommitted work).

**Known pre-existing failures (NOT this initiative):** `tests/test_report_html.py::
test_renders_core_content` + `test_empty_report_renders_fallbacks` fail due to the
uncommitted `src/qa_agent/report/html.py` (earlier Coverage-Gaps removal work). Ignore
when reading suite output; baseline is "2 failed, rest pass".

## Current phase

**Sub-project 2 (Domain-Aware Memory) — code-complete** on branch `feature/domain-memory`.
Feature registry: per-domain `(org_id, host, name)` keyed on test-case verdicts; read
endpoints authed-only. Supabase `features` table + migration applied. Ready for sub-project 3
de-risk spike.

## Sub-project status

- [x] **1. User Accounts** — spec written
- [x] **1. User Accounts** — plan written
- [x] **1. User Accounts** — built + tested + merged
- [x] **2. Domain-Aware Memory** — spec
- [x] **2. Domain-Aware Memory** — plan
- [x] **2. Domain-Aware Memory** — built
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
- [~] T8 — ops: `.env` populated, Supabase redirect allow-list + site_url set, Railway env
      confirmed (no new vars; JWKS needs no secret). Backend E2E green vs real ES256 token.
      Remaining: human browser E2E (signup→confirm→login→reset) + merge.
      ⚠ T1's commit added `SUPABASE_JWT_SECRET`; later REMOVED in the JWKS switch (`4989a76`).
- [x] T9 — docs + master-space update (`9101d91`): new `auth-tenant-model` atom,
      updated `public-url-open` + INDEX + status + CLAUDE.md deferred-work.
- [x] Final whole-branch review (opus) → merge-after-fixes; applied stale-cookie
      refresh fix (`547793f`). No critical/important issues remain.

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
- **2026-06-25** — T7 frontend (frontend-developer) + `/config` (fastapi-developer). Code
  review caught a critical seam: EventSource/img/iframe can't send the bearer header →
  authed runs unwatchable. Fixed at root cause (D11): `current_org` cookie fallback +
  frontend cookie sync. T9 docs (documentation-engineer). Final opus whole-branch review:
  merge-after-fixes → applied stale-cookie preflight refresh. Accounts code-complete; 205 pass.
- **2026-06-25** — Zack granted CLI access; ran T8 ops. **Discovered the hosted Supabase
  project signs ES256, not HS256** ([[jwks-es256-not-hs256]], D12) — the HS256 plan would
  have demoted every authed user. Reworked verifier to JWKS/ES256 (security-engineer),
  dropped `SUPABASE_JWT_SECRET`, pinned `cryptography`. Populated `.env` from Railway, set
  Supabase redirect allow-list + site_url. **Backend E2E vs a real ES256 token: `/runs` 200
  (Bearer + cookie), 401 (anon + garbage); throwaway user cleaned up.** Corrected all docs
  HS256→JWKS. 206 pass. Remaining: human browser E2E + merge.
- **2026-06-25** — **Domain-Aware Memory (sub-project 2) built and documented.** Feature
  registry with per-domain feature memory (org_id, host, name) keyed on test-case verdicts
  (passing/failing/blocked). Supabase `features` table + migration applied; local store
  `_features.json`. Domains derived from `runs` (no schema change). Read endpoints
  `/domains` + `/domains/{host}/features` authed-only. Recorded in knowledge/feature-registry.md
  + agent/maps/qa-agent.md + updated initiative status. Ready for sub-project 3 de-risk.
- **2026-06-25** — Memory built via specialists (urls→python-pro, store→python-pro/postgres-pro,
  runner→backend-developer, api→fastapi-developer, ui→frontend-developer, docs→documentation-engineer).
  Live Supabase E2E proved upsert/dedup/status against the real `features` table. Final opus
  whole-branch review (merge-after-fixes) caught 2 envelope bugs — `loadHistory` + the domains
  Runs list did `runs = await r.json()` but `/runs` returns `{runs:[...]}` → history + per-domain
  runs silently empty (also fixed the accounts history panel); plus status badge `'done'` vs
  `'finished'`. Fixed (`1d366f3`) + `/runs?host` limit/normalize (`fdb9eb0`). 222 pass.
  Sub-project 2 review-complete on `feature/domain-memory`.
