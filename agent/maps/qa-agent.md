# Map — qa-agent (this codebase)

> Where code lives and how it flows. For decisions/gotchas behind it, see the
> linked knowledge atoms. Project status: [../status.md](../status.md).
> Deep architecture rationale: project root `CLAUDE.md`.

## Stack

DeepAgents (LangGraph) + LangChain tools + Playwright (Chromium) + FastAPI + OpenRouter.
All app code under `src/qa_agent/`.

## Request lifecycle

```
POST /run  →  dispatcher.enqueue(run_qa())  →  GET /events/{run_id} (read-through SSE)
```

1. `server/app.py` accepts a `RunRequest`, mints one `run_id` (== thread_id == queue
   key == store key == artifact dir — see [[run-id-is-thread-id]]), creates the run
   record, dispatches `run_qa()` via `app.state.dispatcher`.
2. `runner.py:run_qa()` orchestrates: open `BrowserSession`, deterministic pre-login,
   load per-org master context, build agent, stream events, write evidence to
   `.runs/<run_id>/`, and in `finally` persist record + artifacts (see
   [[finally-publish-order]], [[ephemeral-fs]]).
3. `agent.py:build_agent()` assembles the DeepAgents graph: `build_model()` (OpenRouter
   ChatOpenAI), 11 browser tools, `ImageTrimMiddleware`, `InMemorySaver` checkpointer.
4. Agent loop: `snapshot → plan → act → verify` until all flows have verdicts → emits a
   structured `QAReport`.

## Module index (`src/qa_agent/`)

| Path | Responsibility |
|------|----------------|
| `server/app.py` | FastAPI routes (`/run`, `/events/{id}`, `/runs`, `/report/{id}`, `/artifact`, `/context`, `/health`); lifespan builds stores + dispatcher; HSTS + generic-500 |
| `runner.py` | `run_qa()` top-level orchestrator; persists record + artifacts |
| `store/` | `RunStore`/`ContextStore` protocols; `Local*` (filesystem, default) + `Supabase*` (Postgres + Storage); `factory.build_stores()` selects by `Settings.use_supabase` |
| `auth.py` | Auth seam: `DEFAULT_ORG_ID` + `current_org()` (fixed org today — see [[public-url-open]]) |
| `dispatcher.py` | `LocalDispatcher` — fire-and-forget under a concurrency semaphore; seam for a job queue |
| `net_guard.py` | `assert_public_url()` — best-effort SSRF block (not complete defense) |
| `agent.py` | `build_agent()` — assembles the DeepAgents graph |
| `model.py` | `build_model()` — the OpenRouter ChatOpenAI instance |
| `context_store.py` | Local-FS master-context loader (`load_master_context`) + size cap; distinct from `store/`'s `ContextStore` |
| `browser/session.py` | `BrowserSession` — Playwright lifecycle, screenshot, `build_snapshot()` |
| `browser/tools.py` | 11 LangChain tools: snapshot, click, type_text, read_text, press_key, dismiss_overlay, navigate, login, screenshot, get_console_errors, get_failed_requests |
| `browser/auth_flow.py` | `complete_login()` — deterministic submit + email-2FA state machine (see [[login-deterministic]]) |
| `browser/login.py` | Low-level login DOM primitives |
| `browser/browser_email.py` | Throwaway webmail tab to fetch 2FA codes |
| `inbox.py` | `EmailAccount` + `extract_code()` (IMAP 2FA fallback) |
| `browser/middleware.py` | `ImageTrimMiddleware` — keeps only last N screenshots in context |
| `recording.py` | `RrwebRecorder` — injects vendored rrweb into `session.page` (page-scoped, input-masked), streams DOM events → `recording.rrweb.json`; report replays with vendored rrweb-player. Post-login, best-effort — see [[steel-player-is-live-not-recording]] |
| `report/schema.py` | `QAReport` Pydantic model (structured output) |
| `report/html.py` | Renders `QAReport` → standalone embeddable HTML |
| `report/render.py` | `render_markdown()` — plain-text/Markdown rendering |
| `config.py` | `Settings` (pydantic-settings) — reads `QA_*` env vars |
| `guardrails.py` | Classifies clicks safe/destructive/outbound; blocks per `allow_*` flags |
| `obs.py` | Logging (stderr + rotating file + per-run file) + LangSmith tracing |
| `secrets.py` | `Credentials`; `redact()` strips passwords/username/mailbox pw |
| `prompts.py` | `QA_SYSTEM_PROMPT` — the agent's behavioral spec |
| `urls.py` | `normalize_host()` — domain extraction for feature registry (see [[feature-registry]]) |
| `live.py` | (untracked WIP) live-view helper |

## Feature registry (domain-aware memory)

Each run upserts its tested flows into a **per-domain feature registry** (see
[[feature-registry]]). `RunStore` now supports: `upsert_features()`, `list_domains()`,
`list_features()`. Both local and Supabase backends handle storage and retrieval.

## Snapshot / ref system

`build_snapshot()` enumerates visible interactive elements by ARIA role, assigns
per-generation refs (`s{gen}-e{idx}`). Refs go stale after every action — tools return
`"re-observe: …"` on a stale ref so the agent calls `snapshot` again.

## Artifacts & persistence

Per run → `.runs/<run_id>/`: `run.log`, `events.jsonl`, `report.json`/`report.html`,
`step-NNN.png`. Central rolling log: `.runs/qa-agent.log`. Persistence behavior:
[[ephemeral-fs]], [[supabase-events-replay]], [[finally-publish-order]].

## Tests

`../.venv/bin/pytest -m "not browser"` (fast) · `-m browser` (real Chromium).
`pytest.ini` sets `asyncio_mode = auto`. Markers: `browser` and everything else.
