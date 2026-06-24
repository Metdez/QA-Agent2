# Deploy qa-agent on Railway with Supabase persistence — Design

**Date:** 2026-06-24
**Status:** Approved (design phase) — pending spec review, then implementation plan
**Author:** Zack + Claude (synthesized from 5 specialist subagent reviews)

## Goal

Get the QA agent online as a product on **Railway** (Docker) with **Supabase**
(Postgres + Storage) for persistence. Build the **seams** for future login and
horizontal scale without building login itself. Ship a single instance now;
make scaling later additive, not a rewrite.

## Locked decisions

1. **Seams now, scale later** — single Railway instance; externalize state so a
   second replica / job queue is an additive change.
2. **Supabase (Postgres + Storage)** — run records in Postgres, artifacts in a
   private Storage bucket.
3. **Auth = seam only** — an `org_id` column + a `current_org()` dependency that
   returns a fixed `DEFAULT_ORG_ID` today. No login/signup UI.
4. **No deploy gate for v1** — explicit user decision; accepted risk that the URL
   is open. The gate (shared-secret middleware) is deferred, ~15 lines when wanted.

## Non-goals (named, deferred)

Login/signup UI · JWT verification · per-user (vs per-org) granularity ·
real job queue (Postgres `SKIP LOCKED` / Redis) · separate worker process ·
cross-replica live-event pub/sub · `run_events` child table · `pg_cron` retention.

---

## Architecture

The system keys everything off a `thread_id` and writes artifacts under
`artifacts_dir/<thread_id>/`, plus a global `data/master_context.md`. Today both
are hardcoded to the local filesystem. The design introduces **two storage
protocols** so `runner.py` and `app.py` talk to interfaces, not paths — the
local implementations keep tests offline, the Supabase implementations power prod.

### Components

| Component | Responsibility |
|-----------|----------------|
| `store/` package | `RunStore` + `ContextStore` protocols (`typing.Protocol`, `runtime_checkable`) |
| `LocalRunStore` / `LocalContextStore` | Filesystem (default; tests + local dev) |
| `SupabaseRunStore` / `SupabaseContextStore` | `supabase-py`: Postgres rows + Storage blobs |
| `RunDispatcher` | Interface over run launch; `LocalDispatcher` = today's `asyncio.create_task` |
| `auth.py` | `DEFAULT_ORG_ID` (real UUID) + `current_org()` dependency |
| Supabase migration | `runs` + `org_context` tables, RLS, indexes, seed |
| Docker / Railway config | Pinned deps, Playwright base image, `/health`, `railway.json` |

### Store selection & injection

- Chosen by config: `SUPABASE_URL` present → Supabase impls, else Local.
- Constructed **once** in a FastAPI `lifespan` and set on `app.state.store` /
  `app.state.context_store`. Exposed via a thin `Depends(get_store)` that reads
  `request.app.state` (no per-request construction; trivially overridden in tests).
- `assert isinstance(store, RunStore)` at startup so a misconfigured impl fails
  fast, not at first request.

### Async boundary (critical)

`supabase-py` is **synchronous**. Every call from an async endpoint or from the
`run_qa` task MUST be wrapped in `anyio.to_thread.run_sync` so it never blocks
the event loop (which would stall every live SSE stream + the browser). The
Supabase store methods own this wrapping internally.

### Event persistence ownership

Persistence happens in **one place**: inside `run_qa`'s `_emit()` (closest to the
source, where `events.jsonl` is already written). `app.py`'s `_drive()` stays a
dumb SSE pump. Never persist in both — that double-writes.

### Read-through streaming (scaling seam)

`/events/{run_id}` first **replays persisted events from the store**, then tails
the live in-memory queue. This fixes SSE reconnect today AND is exactly the
behavior a second replica needs later. Cross-replica *live* pub/sub is deferred;
a client on another replica degrades to replay-from-store (acceptable).

### Concurrency & lifecycle safety

- `asyncio.Semaphore(N)` gates Chromium launches; over the cap returns `429`/queued.
  One unbounded `/run` flood OOM-kills the whole single instance otherwise.
- Fix the `_QUEUES` leak: pop the queue / cancel the driver task in a `finally`
  tied to client disconnect.
- On boot, sweep `runs` where `status='running'` → `error` ("interrupted by
  deploy"). Redeploys kill in-flight runs with no resume; be honest about it.

---

## Data model (Supabase)

Single migration `supabase/migrations/<YYYYMMDDHHMMSS>_runs.sql`, idempotent DDL.

### `runs`
- `id uuid primary key` — app-generated (today's `uuid4().hex`, passed as uuid)
- `org_id uuid not null default '<DEFAULT_ORG_UUID>'`
- `url text not null check (char_length(url) <= 2048)`
- `brief text`
- `status text not null default 'running' check (status in ('running','finished','error'))`
- `summary text` — denormalized copy of `report.summary` for fast list views
- `passed int`, `total int`, `defect_count int` — denormalized at finish for lists
- `report jsonb` — full `QAReport` (schema-evolving; do not normalize)
- `created_at timestamptz not null default now()`
- `finished_at timestamptz`
- Indexes: `(org_id, created_at desc)`; partial `(status) where status='running'`

### `org_context`
- `org_id uuid primary key`
- `context text` — per-tenant master context (app enforces 16 KB cap)

### RLS
- **Enabled** on both tables with **no policies** — this blocks the `anon`/
  `authenticated` PostgREST API entirely. The service-role key bypasses RLS
  automatically. **Do not** add a `using (true)` policy (that opens the public API).
- When auth lands: add `org_id = auth.jwt()->>'org_id'` policies.

### Storage
- Private bucket `qa-artifacts`, key `{org_id}/{run_id}/{filename}`.
- MIME-restricted: `image/png`, `application/json`, `text/html`, `text/plain`.
- Cleanup is app-level: deleting a run deletes its row **and** its objects together.

### Seed
- `seed.sql` inserts the `DEFAULT_ORG_ID` row into `org_context` so local dev
  starts with a valid tenant.

---

## Auth seam

- `DEFAULT_ORG_ID = UUID("…")` — a **real UUID with an actual row**, not the
  string `"default"` (a string sentinel becomes an unmigratable blob later).
- `async def current_org() -> str` returns it today.
- Every endpoint takes `org = Depends(current_org)` and every store call is
  org-scoped **now** (no-op filter today). Storage paths encode `org_id` from
  day one. The future JWT swap is a one-line change per handler, not a re-audit.

---

## Security hardening (v1, non-gate)

The deploy gate is OFF per decision. These remain because they fix bugs / protect
the operator, not because they gate access:

- **Redaction:** extend `redact()` to cover `email_password` **and** `username`
  (today only the app password is scrubbed → mailbox password leaks to logs +
  LangSmith). Verify `type_text` cannot echo a typed credential into `events.jsonl`.
- **Minimal SSRF block:** in `_normalize_url`, reject loopback / link-local
  (`169.254.0.0/16`, cloud metadata) / `*.railway.internal`. Protects the Railway
  box from being a proxy; zero impact on real QA targets.
- **Exception handling:** global handler so `/report` stops returning `{exc}`
  internals to clients (app.py:138).
- **HSTS header** (TLS is Railway-terminated; this is one line).

Deferred security (when the gate goes on): shared-secret middleware, anon-key+RLS
for the request path, service-role isolated to a worker, key rotation cadence.

---

## Deployment

- **Pin `requirements.txt` exactly** (`pip-compile`/freeze). `playwright==X` MUST
  match the base-image tag or Chromium won't launch.
- **Base image:** `mcr.microsoft.com/playwright/python:v<X>-jammy` (version-matched).
  Still run `playwright install chromium` (system libs are pre-baked → fast).
- **`workers=1`**, documented. Multiple Uvicorn workers each get a separate
  `_QUEUES` → `/events` silently misses runs. (This is *why* the external-state
  seam matters before scaling.)
- **`/health`** returns immediately `{"status":"ok","store":"local|supabase"}`.
- **`railway.json`:** `builder: dockerfile`, `watchPatterns` (src/, requirements,
  Dockerfile), healthcheck on `/health`.
- **Graceful shutdown:** SIGTERM handler + `timeout_graceful_shutdown` so
  redeploys clean up Chromium instead of orphaning it.
- **Dockerfile:** `COPY src/` (not `COPY . .`) so edits don't bust the pip layer.
- **Railway:** ~3 GB memory (headless Chromium is 200–500 MB/run). Env vars:
  `OPENROUTER`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`.
- **config.py / .env.example:** add Supabase settings; `@lru_cache` on
  `get_settings()` (re-read several times per request today).

---

## Testing (TDD)

- Store protocols tested against `LocalRunStore`/`LocalContextStore` (no network).
- Supabase impls behind a `supabase` marker / mocked client.
- Auth dependency overridden to a test org via `app.state` swap.
- New persistence, dispatcher, read-through, semaphore, and redaction logic each
  get a failing test first.

---

## Execution (agents & skills)

- **Skills:** `writing-plans` (next), `test-driven-development`, `systematic-debugging`.
- **Subagents (drafting/review):** `fastapi-developer` (store + endpoints),
  `database-administrator` (migration + RLS), `docker-expert` + `deployment-engineer`
  (Dockerfile + Railway), `security-engineer` (redaction + SSRF review).

---

## Work tiers

**Tier 1 — Deploy + persistence (the goal):** stores, migration, runner/app
wiring, org-scoped read endpoints + `GET /runs`, Docker/Railway hardening, config.

**Tier 2 — Scaling seams (cheap, prevents the `/run` rewrite):** `RunDispatcher`
interface, read-through `/events`, concurrency semaphore + queue-leak fix,
boot-time orphaned-run sweep.

**Non-gate security fixes:** redaction, minimal SSRF block, exception handler, HSTS.
