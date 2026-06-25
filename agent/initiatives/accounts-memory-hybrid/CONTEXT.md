# Context — how this fits the codebase

> The codebase seams, files, gotchas, and env this initiative touches. Add to it as
> we learn. Big-picture map lives at [../../maps/qa-agent.md](../../maps/qa-agent.md).

## Auth seam (the heart of sub-project 1)

- `src/qa_agent/auth.py` — today `current_org()` returns a fixed `DEFAULT_ORG_ID`.
  Becomes: verify bearer JWT → uid, else `DEMO_ORG_ID` (= the old default). Add
  `require_user()` for authed-only routes.
- All 13 routes in `src/qa_agent/server/app.py` already `Depends(current_org)`, so
  real auth is concentrated in that one function — no per-route rewiring except
  swapping `/runs` to `Depends(require_user)`.
- `current_org()` must stay **callable with no args** (existing `tests/test_auth.py`
  does `await current_org()`), so the auth header is an optional `Header(default=None)`.

## Persistence

- `src/qa_agent/store/` — `RunStore`/`ContextStore` protocols; everything is already
  `org_id`-scoped. Reusing `org_id` as the auth uid means **no store changes** for
  Accounts. Memory (sub-project 2) adds new tables here.
- DB migrations: `supabase/migrations/` (apply via `supabase db push`). `runs` +
  `org_context` tables exist with **RLS on, no policies** (service-role bypasses).

## Frontend

- `src/qa_agent/server/static/index.html` — single self-contained file (HTML+CSS+
  vanilla JS, no build step). The existing password fields are the **target app's**
  creds (for the agent to log into the site under test), NOT user-account auth.
- Auth UI added via supabase-js (CDN). Front-end agent owns the implementation
  (project rule: use the front-end agent for front-end).

## Gotchas / landmines

- **Gating `/runs` breaks its anonymous tests** — `test_server_runs.py` calls `/runs`
  with no auth and expects 200. They must be updated to authenticate (override
  `current_org` to a non-demo uid). Tracked in plan T6.
- **Reset-password tokens arrive in the URL fragment** (`#access_token…&type=recovery`),
  not the query string — parse `location.hash.slice(1)`.
- **Supabase token expiry = 1h** (`jwt_expiry = 3600`). Long runs cross it: attach the
  bearer via `supabase.auth.getSession()` **per fetch** (auto-refreshes), never cache.
- **Supabase Redirect URLs allowlist** must include localhost + Railway or reset emails
  are rejected.
- **FastAPI `Header(default=None)` sentinel** — a dependency param with `Header(default=None)`
  only resolves to `None` through DI. A *direct* no-arg call (`await current_org()`, as the
  tests do) receives the `Header(None)` FieldInfo sentinel, not `None`. Guard with
  `isinstance(authorization, str)`, not a truthiness/`None` check (found in T2).
- **Single worker only** (`workers=1`) — the in-process demo `RateLimiter` and the live
  `_QUEUES` rely on it. See [../../knowledge/no-multi-worker.md](../../knowledge/no-multi-worker.md).
- **Ephemeral FS** — `.runs/` wiped on redeploy; records/artifacts survive via Supabase.
  See [../../knowledge/ephemeral-fs.md](../../knowledge/ephemeral-fs.md).
- **Hybrid's hidden hard part** — the agent does NOT produce Playwright `.spec.ts`
  today; it drives the browser via an ephemeral ref system (`s1-e0` refs). Generating a
  robust, replayable script is the riskiest bet — but see the Playwright official agents
  below, which appear to solve exactly this.

## Key external reference — Playwright official AI agents (for sub-project 3)

A full **`playwright/` repo is cloned at the project root.** It ships Playwright's
official agentic-testing trio — the likely blueprint/answer for Hybrid Execution:

- `playwright/packages/playwright/src/agents/playwright-test-planner.agent.md` —
  explores a web app, saves a test **plan** (→ our "Known Features" discovery).
- `.../playwright-test-generator.agent.md` — writes a `.spec.ts` via `browser_snapshot`
  + `generator_write_test`, using **stable generated locators** (→ "agent writes a
  reusable script"; solves the ephemeral-ref problem our agent has today).
- `.../playwright-test-healer.agent.md` — runs tests, debugs failures, regenerates
  locators (→ "feature changed / script failing → re-heal", and the registry's
  `failing` status path).
- Matching prompts: `.../playwright-test-{plan,generate,coverage,heal}.prompt.md`.
- Installable Claude-Code form (example): `playwright/examples/todomvc/.claude/agents/`.

These run over the **Playwright MCP** (`playwright-test/browser_*`, `..._write_test`,
`test_run`, `test_debug`). **Decision pending (DECISIONS D10):** adopt this trio vs
build script-gen into our existing DeepAgents loop. Evaluate during the sub-project-3
de-risk spike, before writing its spec.

## Env vars

Existing: `OPENROUTER`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
New (this initiative): `QA_DEMO_RUN_LIMIT`, `QA_DEMO_RUN_WINDOW_S` (demo-lane rate limit knobs).
**No `SUPABASE_JWT_SECRET`** — JWT verification is JWKS/ES256 against the public JWKS
derived from `SUPABASE_URL` (see [maps link in INDEX] knowledge `jwks-es256-not-hs256`).
Railway prod already has `SUPABASE_URL`, so the auth feature needs **no new Railway env**.

## Test commands

- Fast unit: `../.venv/bin/pytest -m "not browser"`
- Single file: `../.venv/bin/pytest tests/test_auth.py -v`
- `pytest.ini` sets `asyncio_mode = auto` (async tests need no decorator).
