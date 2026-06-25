# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Agent master space (`agent/`)

`agent/INDEX.md` is your front door. **Read it at the start of every session**
before exploring code — it routes you to the codebase map, known gotchas, and
past decisions so you don't re-discover what's already known.

**Read:** start at `agent/INDEX.md`, follow the one-line descriptions to the
maps/atoms relevant to your task. Don't grep the whole repo for something a map
already answers.

**Dispatch:** before non-trivial or specialist work, check
`agent/maps/agent-roster.md` — it maps work-types to the right specialist subagent
and lists the master-space context to hand it (a subagent starts blank, so pass it
the paths, not the whole files — see `agent/knowledge/dispatch-handoff.md`).

**Write — when you learn something durable, before you finish the task:**
- New decision, gotcha, lesson, or convention → create `agent/knowledge/<slug>.md`
  with frontmatter (`name`, `description`, `type`, `updated`) and add one line to
  `agent/INDEX.md`. Link every new atom to ≥1 related atom with `[[slug]]`.
- Codebase structure changed → update `agent/maps/qa-agent.md`.
- Project status/checklist moved → update `agent/status.md`.

**Maintain:**
- Atom covers 2+ topics or exceeds ~150 lines → split it, relink, update INDEX.
- A fact is now wrong → fix it and bump `updated:`; if obsolete, delete the file
  **and** its INDEX line. Never leave a router pointing at a deleted file.
- After editing `agent/`, run `python3 agent/check_links.py` (must print `OK`).

**Don't** record what the code/git already says, one-off conversation detail, or
secrets — only what's durable and non-obvious (why a decision was made, a trap to
avoid). `agent/` = operational knowledge to act now; `docs/` = historical design
record (specs/plans/logs).

## Environment

The `.venv` lives at the **workspace root** (one level above this project). All commands below assume you're running from inside `qa-agent/`.

```bash
# Install dependencies
../.venv/bin/pip install -r requirements.txt
../.venv/bin/playwright install chromium

# Run the web UI (http://127.0.0.1:8000)
PYTHONPATH=src ../.venv/bin/python -m qa_agent

# Alternate port if 8000 is taken
PYTHONPATH=src ../.venv/bin/python -m uvicorn qa_agent.server.app:app --port 8765
```

**Required `.env`** (at project root): `OPENROUTER=<key>`. See `.env.example` for all options.

## Deployment & Infrastructure

**Hosting**: Railway. **Database/Auth**: Supabase. Both CLIs are installed and linked to this repo.

| Service | Project | Notes |
|---------|---------|-------|
| Railway | `agile-charisma` → env `production` → service **QA-Licom-Agent** (repo `Metdez/QA-Licom-Agent`) | `railway up` deploys; `railway status`/`railway logs` to inspect |
| Supabase | **Licom-ai** (ref `myuhbyjquxutcifhmgja`, us-east-2) | `supabase db push` applies migrations; config in `supabase/config.toml` |

**Local Supabase stack** runs in Docker (`supabase start` → Postgres + Auth + Studio). Docker Desktop's CLI is on PATH via a line in `~/.zshrc` (the daemon must be running first). New terminals pick it up automatically.

**Deploy caveats on Railway**:
- Playwright needs system libs — the image derives from `mcr.microsoft.com/playwright/python:v1.60.0-noble`. The tag must match the pinned `playwright` version, and the distro must be **noble** (Python 3.12): the older `jammy` ships Python 3.10, which `deepagents` (≥3.11) rejects.
- **Single worker only** (`workers=1`). Live-run state is held in an in-process `_QUEUES` dict; multiple Uvicorn workers would each get a separate copy and `/events` would silently miss runs.
- The filesystem is **ephemeral** — `.runs/` is wiped on redeploy. Run *records* and *artifacts* now survive via Supabase (below); the local `.runs/` dir is just the working copy.

**Persistence is wired** (env-gated). When `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are set, runs persist to Supabase Postgres (`runs`, `org_context`, `features` tables) + a private Storage bucket `qa-artifacts`; otherwise the app falls back to the local filesystem store (default, used by tests). The `features` table holds domain-aware memory (per-domain feature registry, keyed org_id/host/name; populated from each run's test cases). Required Railway env: `OPENROUTER`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`.

**Deploy steps**: `supabase db push` (applies `supabase/migrations/`), create the private `qa-artifacts` bucket (MIME-restricted: png/json/html/text) in Studio, set the Railway env vars, then `railway up`. Healthcheck is `GET /health`.

**Auth is live (partial)**: Supabase Auth + user accounts are built. `current_org()` verifies a Supabase **ES256** JWT against the project's **JWKS** (PyJWT `PyJWKClient`; token from the `Authorization` header or `access_token` cookie) → returns the user's uid; no/invalid token falls back to `DEMO_ORG_ID`. (No `SUPABASE_JWT_SECRET` — keys come from the public JWKS; only `SUPABASE_URL` is needed.) Authed-only routes like `GET /runs` use `require_user()` to gate (401 to anonymous). The **demo lane remains open by design**: anonymous `POST /run` is allowed, rate-limited per client IP. See **Deferred work** below for what's still pending (per-user RLS).

## Tests

```bash
# Fast unit tests (no browser)
../.venv/bin/pytest -m "not browser"

# Browser tests (launches real Chromium)
../.venv/bin/pytest -m browser

# Single test file
../.venv/bin/pytest tests/test_runner.py

# Debug scripts (no OpenRouter spend)
PYTHONPATH=src ../.venv/bin/python scripts/verify_auth.py   # live login + 2FA flow
PYTHONPATH=src ../.venv/bin/python scripts/demo_run.py      # full run against local fixture
```

`pytest.ini` sets `asyncio_mode = auto` — async tests need no extra decorator. Two markers: `browser` and everything else.

## Architecture

**Stack**: DeepAgents (LangGraph-based agent framework) + LangChain tools + Playwright + FastAPI + OpenRouter.

### Request lifecycle

```
POST /run  →  dispatcher.enqueue(run_qa())  →  GET /events/{run_id} (read-through SSE)
```

1. `server/app.py` accepts a `RunRequest` (url, brief, optional creds), mints one `run_id` (reused as the run's `thread_id` so the queue key == store key == artifact dir), creates the run record, and dispatches `run_qa()` via `app.state.dispatcher` (a `LocalDispatcher` with an `asyncio.Semaphore` concurrency cap — the seam for a future job queue). Events flow to a live in-memory queue.
2. `runner.py:run_qa()` orchestrates the lifecycle: opens `BrowserSession`, runs deterministic pre-login, loads per-org master context from the store, builds the agent, streams events, writes evidence to `.runs/<run_id>/`, and in `finally` persists the run record (`finish_run`) + publishes artifacts to the store.
3. `agent.py:build_agent()` assembles the DeepAgents graph with `build_model()` (OpenRouter via LangChain's `ChatOpenAI`), 11 browser tools, `ImageTrimMiddleware`, and an `InMemorySaver` checkpointer.
4. The agent loops: `snapshot → plan → act → verify` until all flows have verdicts, then emits a structured `QAReport`.

### Key modules

| Path | Responsibility |
|------|----------------|
| `server/app.py` | FastAPI: `/run`, `/events/{id}` (read-through SSE), `/runs`, `/report/{id}`, `/artifact?run_id=&name=`, `/context`, `/health`; lifespan builds the stores + dispatcher onto `app.state`; HSTS + generic-500 handler |
| `runner.py` | `run_qa()` — top-level orchestrator; persists run record + artifacts via the store |
| `store/` | `RunStore`/`ContextStore` protocols + `RunRecord`; `LocalRunStore`/`LocalContextStore` (filesystem, default) and `SupabaseRunStore`/`SupabaseContextStore` (Postgres + Storage, `anyio`-wrapped); `factory.build_stores()` selects by `Settings.use_supabase` |
| `auth.py` | Auth seam: `DEFAULT_ORG_ID` + `current_org()` dependency (returns the fixed org today; swap for JWT later) |
| `dispatcher.py` | `LocalDispatcher` — fire-and-forget run launch under a concurrency semaphore (`join()` for tests/shutdown); seam for a Postgres/Redis job queue |
| `net_guard.py` | `assert_public_url()` — best-effort SSRF block (rejects RFC1918/loopback/link-local/metadata, fails closed on DNS error). NOT a complete defense (see Deferred work) |
| `agent.py` | `build_agent()` — assembles DeepAgents graph |
| `model.py` | `build_model()` — the OpenRouter `ChatOpenAI` instance (model id, temperature, headers); called by `agent.py` |
| `context_store.py` | Local-filesystem master-context loader (`load_master_context`) + `MAX_CONTEXT_BYTES` cap; distinct from `store/`'s `ContextStore` protocol — this is the FS path `app.py` imports |
| `browser/session.py` | `BrowserSession` — Playwright lifecycle, screenshot, `build_snapshot()` |
| `browser/tools.py` | 11 LangChain tools: `snapshot`, `click`, `type_text`, `read_text`, `press_key`, `dismiss_overlay`, `navigate`, `login`, `screenshot`, `get_console_errors`, `get_failed_requests` |
| `browser/auth_flow.py` | `complete_login()` — deterministic credential submit + email-2FA state machine (orchestrates `browser/login.py`) |
| `browser/login.py` | Low-level login DOM primitives: `perform_login`, `on_login_page`, `find_otp_field`, `enter_2fa_code` |
| `browser/browser_email.py` | Opens a throwaway webmail tab to fetch 2FA codes |
| `inbox.py` | `EmailAccount` (mailbox config) + `extract_code()` — IMAP-based 2FA code retrieval/parsing |
| `browser/middleware.py` | `ImageTrimMiddleware` — keeps only the last N screenshots in model context |
| `report/schema.py` | `QAReport` Pydantic model (the agent's structured output) |
| `report/html.py` | Renders `QAReport` to a standalone embeddable HTML report |
| `report/render.py` | `render_markdown()` — plain-text/Markdown rendering of a `QAReport` |
| `config.py` | `Settings` (pydantic-settings) — reads `QA_*` env vars from `.env` |
| `guardrails.py` | Classifies click actions as safe/destructive/outbound; blocks per `Settings.allow_*` flags |
| `obs.py` | Logging setup (stderr + rotating file + per-run file) and LangSmith tracing |
| `secrets.py` | `Credentials` dataclass; `redact()` strips passwords from log strings |
| `prompts.py` | `QA_SYSTEM_PROMPT` — the agent's complete behavioral spec |

### Snapshot / ref system

`BrowserSession.build_snapshot()` enumerates visible interactive elements by ARIA role and assigns per-generation refs (`s{gen}-e{idx}`, e.g. `s1-e0`). Refs go stale after every action — tools return a `"re-observe: …"` message on a stale ref so the agent knows to call `snapshot` again.

### Auth flow design

Login is **deterministic Python, not LLM-driven**. `auth_flow.complete_login()` runs the full state machine: submit credentials → check for 2FA → if yes, open webmail tab, read code, enter it, confirm advance. Credentials and OTP codes are never sent to the model; passwords are redacted from every status string returned.

### Artifacts

Every run writes to `.runs/<run_id>/` (gitignored, local working copy):
- `run.log` — full DEBUG log for that run
- `events.jsonl` — every streamed event (model messages + tool calls)
- `report.json` / `report.html` — final `QAReport` (HTML is `embed=True`, self-contained)
- `step-NNN.png` — screenshots taken by the agent

Central rolling log (all runs): `.runs/qa-agent.log` — safe to `tail -f`.

**Store persistence**: in `finally`, `run_qa()` writes the run record (`finish_run` with status + the parsed report) and publishes each evidence file (`.png/.json/.html/.jsonl`, excluding the store's own `run.json` meta) via `store.save_artifact`. For the local store this co-locates with `.runs/`; for Supabase it uploads to `qa-artifacts/{org_id}/{run_id}/{name}`. `/report/{id}` serves the stored self-contained `report.html`; `/events` replays `events.jsonl` from the store for finished runs (live runs tail the in-memory queue — read-through is **OR, not AND**, to avoid double-delivery). `append_event` is a no-op on the Supabase store (events.jsonl is uploaded whole at finish).

### Persistence & multi-tenancy seams

Every run/artifact carries an `org_id`; every read endpoint is org-scoped via `current_org()` (a fixed `DEFAULT_ORG_ID` today — single tenant, but the filter is already wired so enabling real auth is one function body). On boot the lifespan calls `sweep_orphans()` to mark deploy-interrupted `running` rows as `error` (runs can't resume across a redeploy). `secrets.redact()` scrubs the app password, **username, and mailbox password** from logs/events/traces.

### Guardrails

`guardrails.py` blocks destructive (delete/archive/purge) and outbound (invite/send email/billing) actions unless `Settings.allow_destructive` or `Settings.allow_outbound` are `True`. The `click` tool passes its `description` argument through `classify_action()` before executing.

## Deferred work (named, not built)

Intentionally out of scope for now — all additive on the existing seams:
- **Complete SSRF defense** — `net_guard` is best-effort and does **not** stop DNS-rebinding or HTTP-redirect-to-internal. The real fix is a network-layer egress firewall (block RFC1918/link-local) on Railway, or IP-pinning / per-navigation re-validation.
- **Per-tenant RLS policies** — Supabase Auth JWT verification landed in `current_org()`; per-user RLS policies remain (tables ship RLS-enabled-no-policy; backend enforces isolation in app for now). Real multi-tenant gate when RLS policies are written.
- **Horizontal scale** — a Postgres `SKIP LOCKED` (or Redis) job queue behind the `RunDispatcher` interface, a separate worker process, and cross-replica live-event pub/sub (today a 2nd replica replays from the store but isn't live).
- **Service-role isolation** — the app currently holds the Supabase service-role key (bypasses RLS); move it to an isolated worker / prefer anon-key+RLS on the request path; rotate.
- **Storage retention** — no TTL on `qa-artifacts`; add a `pg_cron`/Edge-Function cleanup that deletes the `runs` row + its objects together.
- **Minor** — `report/html.py` `embed=False` branch still references the removed `/artifact?path=` (dead path; production always renders `embed=True`); add Supabase storage-path unit tests (`get_events`/`save_artifact`/`artifact_bytes`/`sweep_orphans`).
