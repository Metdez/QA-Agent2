# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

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
POST /run  →  asyncio.create_task(run_qa())  →  GET /events/{run_id} (SSE stream)
```

1. `server/app.py` accepts a `RunRequest` (url, brief, optional creds) and spawns `run_qa()` as a background task. Events queue to SSE.
2. `runner.py:run_qa()` orchestrates the full lifecycle: opens `BrowserSession`, runs deterministic pre-login, builds the agent, streams events, and persists all artifacts.
3. `agent.py:build_agent()` assembles the DeepAgents graph with `build_model()` (OpenRouter via LangChain's `ChatOpenAI`), 11 browser tools, `ImageTrimMiddleware`, and an `InMemorySaver` checkpointer.
4. The agent loops: `snapshot → plan → act → verify` until all flows have verdicts, then emits a structured `QAReport`.

### Key modules

| Path | Responsibility |
|------|----------------|
| `server/app.py` | FastAPI: `/run`, `/events/{id}` (SSE), `/report/{id}`, `/artifact` |
| `runner.py` | `run_qa()` — top-level orchestrator; artifact persistence |
| `agent.py` | `build_agent()` — assembles DeepAgents graph |
| `browser/session.py` | `BrowserSession` — Playwright lifecycle, screenshot, `build_snapshot()` |
| `browser/tools.py` | 11 LangChain tools: `snapshot`, `click`, `type_text`, `read_text`, `press_key`, `dismiss_overlay`, `navigate`, `login`, `screenshot`, `get_console_errors`, `get_failed_requests` |
| `browser/auth_flow.py` | `complete_login()` — deterministic credential submit + email-2FA state machine |
| `browser/browser_email.py` | Opens a throwaway webmail tab to fetch 2FA codes |
| `browser/middleware.py` | `ImageTrimMiddleware` — keeps only the last N screenshots in model context |
| `report/schema.py` | `QAReport` Pydantic model (the agent's structured output) |
| `report/html.py` | Renders `QAReport` to a standalone embeddable HTML report |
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

Every run writes to `.runs/<thread_id>/` (gitignored):
- `run.log` — full DEBUG log for that run
- `events.jsonl` — every streamed event (model messages + tool calls)
- `report.json` — final `QAReport`
- `step-NNN.png` — screenshots taken by the agent

Central rolling log (all runs): `.runs/qa-agent.log` — safe to `tail -f`.

### Guardrails

`guardrails.py` blocks destructive (delete/archive/purge) and outbound (invite/send email/billing) actions unless `Settings.allow_destructive` or `Settings.allow_outbound` are `True`. The `click` tool passes its `description` argument through `classify_action()` before executing.
