# QA Tester Agent — Mission Control

> **Single source of truth for this build.** All context lives here so it isn't spread
> across the conversation. This file is updated **after every task** — the checklist
> below always reflects exactly where we are. Read this first when resuming work.

**Last updated:** 2026-06-21 · **Current position:** ✅ **BUILD COMPLETE through Task 19 + observability hardened — 46 tests pass.** LangSmith tracing wired end-to-end and verified live; every run now also persists detailed logs + evidence to disk. Only **Task 20** (human-gated live smoke test vs Enlaye) remains.

> **Observability (set up & verified 2026-06-21).** Every run is recorded 4 ways: console logs, **persistent disk logs** (`.runs/<id>/run.log` + `events.jsonl` + `report.json` + screenshots, plus a central rolling `.runs/qa-agent.log`), **LangSmith traces** (project `QA-Tester` — the root `.env` holds `LANGSMITH_*`), and OpenRouter activity. Smoke-test it with `PYTHONPATH=qa-agent/src .venv/bin/python qa-agent/scripts/demo_run.py`. See [README.md](README.md#observability).

**Handoff docs:** [docs/COMPLETED-1-foundation-and-browser.md](docs/COMPLETED-1-foundation-and-browser.md) · [docs/COMPLETED-2-report-and-prompts.md](docs/COMPLETED-2-report-and-prompts.md) · [docs/REMAINING-agent-assignments.md](docs/REMAINING-agent-assignments.md) ← remaining tasks with `.claude` agent assignments

**How to run it:** `PYTHONPATH=qa-agent/src .venv/bin/python -m qa_agent` → open http://127.0.0.1:8000 (or run uvicorn on another port if 8000 is busy — see [README.md](README.md)). Needs a real `OPENROUTER` key in `.env` for a real run; with a dummy key the live view shows `run_started → error(401) → run_finished`.

---

## Interlinked documents (read in this order)

| Doc | Purpose |
|-----|---------|
| [docs/superpowers/plans/2026-06-21-qa-tester-agent.md](../docs/superpowers/plans/2026-06-21-qa-tester-agent.md) | **The plan** — task-by-task TDD steps with full code |
| [brainstorms/2026-06-20-qa-agent-deepagents.md](../brainstorms/2026-06-20-qa-agent-deepagents.md) | Locked product decisions (source of intent) |
| [Canary teardown](../Canary%20%28runcanary.ai%29%20—%20Full%20Product%20%26%20Market%20Teardown.md) | Competitor reference |
| [AGENTS.md](../AGENTS.md) · [FRONTEND-MAP.md](../FRONTEND-MAP.md) · [BACKEND-MAP.md](../BACKEND-MAP.md) | Enlaye (the test target) maps |
| [README.md](README.md) | How to run/test (created in Task 17) |

---

## What we're building (one paragraph)

A local web app: paste a feature **URL** (required) + optional login + optional brief →
a DeepAgents + raw-Playwright agent autonomously drives Chrome, exercises the feature
**non-destructively**, and returns a structured, evidence-backed QA report, streamed live.
POC bar: "main functions work, no 5xx." Tested against Enlaye's **Automations** module on pre-prod.

## Locked decisions (don't re-litigate — kept here so context stays centralized)

- **Stack:** DeepAgents (Python) + Playwright `async_api` (Chromium) + `ChatOpenAI` → OpenRouter, model `openai/gpt-5.5` via `QA_MODEL` env (swappable).
- **Guardrails:** non-destructive by default — enforced **in the `click` tool**; no deletes/outbound unless opted in (`allow_destructive`/`allow_outbound`).
- **Secrets:** creds in-memory per run, redacted, used only to drive the browser login — **never sent to the LLM**.
- **UI:** FastAPI + SSE live view (one language). **Local-only** (127.0.0.1).
- **Report:** Pydantic `QAReport` as `response_format` (per-flow Pass/Fail/Blocked/Skipped + screenshots + console/network + ranked defects + coverage gaps).
- **Testing:** deterministic logic fully unit-tested; browser tools hit a **local HTML fixture only**; live end-to-end vs Enlaye is a **manual** smoke test gated on (a) laptop→pre-prod reachability, (b) pre-prod 2FA-free.

---

## Agent assignment — who owns which part

| Group | Part | Specialist agent (inline: I act as this expert) | Key files |
|-------|------|--------------------------------------------------|-----------|
| **A** | Foundation: scaffold, config, model, secrets | `python-pro` | `config.py`, `model.py`, `secrets.py` |
| **B** | Browser tools: Playwright session + tools + guardrails | `python-pro` / `test-automator` | `guardrails.py`, `browser/session.py`, `browser/tools.py`, `fixtures/sample_app.html` |
| **C** | Report: schema + Markdown renderer | `python-pro` | `report/schema.py`, `report/render.py` |
| **D** | Agent brain: system prompt + DeepAgents assembly | `prompt-engineer` / `ai-engineer` | `prompts.py`, `agent.py` |
| **E** | Runner + live-view server | `fastapi-developer` / `backend-developer` | `runner.py`, `server/app.py`, `server/static/index.html`, `__main__.py` |
| **F** | Codebase brief generator (runs in Enlaye repo) | `prompt-engineer` | `prompts/codebase-brief-generator.md` |
| **G** | Integration & demo | — | full suite + manual smoke test |

> Inline mode: I execute each group myself, adopting that specialist's lens. If we switch to
> subagent-driven later, this table is the dispatch map.

---

## Live checklist (updated after every task)

Status key: ⬜ not started · 🟡 in progress · ✅ done · ⛔ blocked

### Group A — Foundation
- ✅ **Task 1** — Project scaffold + dependencies (deps + Chromium installed into root `.venv`)
- ✅ **Task 2** — Settings/config (`config.py`) — 2 tests pass
- ✅ **Task 3** — OpenRouter model factory (`model.py`) — 1 test pass
- ✅ **Task 4** — In-memory credentials + redaction (`secrets.py`) — 3 tests pass

### Group B — Browser tools
- ✅ **Task 5** — Non-destructive guardrails (`guardrails.py`) — 5 tests pass
- ✅ **Task 6** — Local test fixture page (`fixtures/sample_app.html`)
- ✅ **Task 7** — BrowserSession lifecycle + console/network capture (`browser/session.py`) — browser test pass
- ✅ **Task 8** — Browser tools for DeepAgents (`browser/tools.py`) — 3 browser tests pass

### Group C — Report
- ✅ **Task 9** — Report schema (`report/schema.py`) — 1 test · _python-pro_
- ✅ **Task 10** — Markdown renderer (`report/render.py`) — 2 tests · _python-pro_

### Group D — Agent brain
- ✅ **Task 11** — QA system prompt (`prompts.py`) — 1 test · _prompt-engineer_
- ✅ **Task 12** — Agent assembly (`agent.py`) — 1 browser test · _ai-engineer_

### Group E — Runner + live-view server
- ✅ **Task 13** — Runner with injectable agent (`runner.py`) — 1 test · _backend-developer_
- ✅ **Task 14** — Run orchestration + login (`runner.py`) — 1 browser test · _backend-developer_
- ✅ **Task 15** — FastAPI server + SSE (`server/app.py`) — 2 tests · _fastapi-developer_
- ✅ **Task 16** — Live-view single page (`server/static/index.html`) + artifact route · _fastapi-developer_
- ✅ **Task 17** — Entry point + README (`__main__.py`, `README.md`) · _technical-writer_

### Group E.5 — Dogfood: live UI test of the live view (found + fixed 2 defects)
- ✅ **Defect A** (High) — `stream_events` crashed on a `None` graph-update payload (`AttributeError`). Fixed: `(payload or {}).get(...)`. Regression test added. · _debugger_
- ✅ **Defect B** (Medium) — crashed runs rendered as a clean green `run_finished` (the `error` event was streamed *after* `run_finished`, which the client closes on, hiding it). Fixed: `run_qa` now emits `error` *before* `run_finished`. Verified live in-browser. Regression test added. · _debugger_
- ✅ **Defect C** (High) — **login wall not cleared on real Enlaye run.** Pre-login did `goto(url, domcontentloaded)` then immediately queried for input fields, but Enlaye is a Clerk-backed SPA ("Secured by") that client-side-redirects to the login UI *after* DOMContentLoaded → selectors found nothing, pre-login silently no-op'd, agent landed on the sign-in page and flailed clicking generic `button` (30s timeout). **Fix:** new `browser/login.py::perform_login` waits for the login form to mount and handles single-page + two-step (email→password) flows; exposed as a new agent **`login` tool** that reads creds from the in-memory `BrowserSession` (**never sent to the LLM**, password redacted from output). Pre-login now uses it (best-effort, non-fatal); system prompt instructs the agent to call `login` on any sign-in page. 2 regression tests (auth via SPA fixture + no-creds coverage-gap). **30 tests pass.**

### Group E.6 — Email-based 2FA (new feature)
- ✅ **Email-2FA tool** — when a login flow emails a one-time code, the agent calls `get_email_verification_code`. **Primary path is browser-based** (`browser/browser_email.py::fetch_code_via_browser`): it opens a *second browser tab*, signs in to webmail (`QA_WEBMAIL_URL`, default `outlook.office.com/mail/`) via `perform_login` (handles MS email→Next→password→Sign in + "Stay signed in?"), polls the inbox text, and extracts the code with the hint-gated regex (`inbox.py::extract_code`); the throwaway tab is closed and the app tab (`session.page`) is never touched. **Fallback is IMAP** (`inbox.py`) for mailboxes that still allow basic auth/app passwords. New UI fields (Outlook email + password), `RunRequest.email_address/email_password`, `EmailAccount` on the session, threaded through `run_qa`. **Email password is typed by code into the webmail form — never logged or sent to the LLM**; only the transient code is returned. 8 tests (regex extraction, repr redaction, IMAP poll loop, no-account coverage-gap, + 2 real-browser: second-tab sign-in reads code & app tab survives, wrong-password→None). **Why browser, not IMAP-first:** live run showed Enlaye's MS365 mailbox returns `AUTHENTICATE failed` (IMAP basic-auth disabled); browser webmail login uses modern auth and works. **Remaining risk:** if the webmail login *itself* enforces interactive MFA, automated sign-in stalls — that's an account-policy wall, not a code bug.

### Group F — Codebase brief generator
- ✅ **Task 18** — Brief-generator prompt (`prompts/codebase-brief-generator.md`) — 1 test · _prompt-engineer_

### Group G — Integration & demo
- ✅ **Task 19** — Full suite green (**26 passed**) · _test-automator_
- ⬜ **Task 20** — Manual smoke test vs Enlaye (human-run; gated on the two flags) → **Zack** ← only remaining item

---

## Run log (newest first — append a line when a task completes)

- **2026-06-21** — 🔭 **Observability wired + hardened.** Set up LangSmith for the Claude Agent SDK quickstart (root `langsmith_quickstart.py`) and confirmed the QA agent auto-traces to LangSmith project **QA-Tester** (root `.env` holds `LANGSMITH_*`). Verified live end-to-end with a new repeatable demo (`scripts/demo_run.py`) driving the agent against `fixtures/sample_app.html` — the agent autonomously caught both planted defects (404 + console error) and the `created: unnamed` edge case, and the trace (ChatOpenAI + DeepAgents middleware stack: Todo/Filesystem/SubAgent/Summarization/PromptCaching) showed up in LangSmith. **Closed the persistence gap:** logs were stderr-only, so `obs.py` now adds a central rolling `.runs/qa-agent.log` + per-run `run.log`, and `runner.py` writes per-run `events.jsonl` + `report.json` alongside the screenshots. 7 new tests (`test_obs.py` + runner disk-evidence assertions). **46 tests pass.** (Also surfaced + you fixed a low OpenRouter balance mid-session.)
- **2026-06-21** — ✅ **BUILD COMPLETE (Tasks 12–19).** Resumed from pause and ran the dispatch order with real `.claude` subagents: Task 12 `ai-engineer` (agent assembly), Tasks 13–14 `backend-developer` (runner + run_qa/login), Tasks 15–16 `fastapi-developer` (FastAPI SSE server + live-view page + artifact route), Task 17 `technical-writer` (entry point + README), Task 19 `test-automator` (**26 tests pass**). Orchestrator verified + committed each.
- **2026-06-21** — 🐞 **Dogfood UI test found 2 real defects.** Launched the server locally (dummy key, headless) and drove the live view with the chrome-devtools browser tools. Raw SSE revealed `run_started → run_finished → error` — exposing **Defect A** (`stream_events` crash on `None` payload) and **Defect B** (error hidden behind early `run_finished`). `debugger` fixed both with TDD regression tests; re-ran live in-browser and confirmed the error now renders before `run_finished`. The QA agent caught bugs in its own plumbing.
- **2026-06-21** — ⏸ **Paused for handoff.** Wrote 3 handoff docs (2 completed-work + 1 remaining-work with `.claude` agent assignments). **Groups C + prompts done via real subagents:** Tasks 9–10 (`python-pro`), Task 11 + 18 (`prompt-engineer`); orchestrator verified 16 non-browser tests green and committed. Build resumes at Task 12 (`ai-engineer`).
- **2026-06-21** — **Group B complete.** Task 5 ✅ guardrails. Task 6 ✅ HTML fixture. Task 7 ✅ BrowserSession (real Chromium captures console error + HTTP 404). Task 8 ✅ 7 Playwright tools w/ tool-level guardrail. **Deviation from plan:** tests serve fixtures over a real local HTTP server (conftest `fixture_base_url`) instead of `file://`, so failed fetches yield genuine HTTP 404s. All browser tests green.
- **2026-06-21** — **Group A complete.** Task 3 ✅ `model.py` (ChatOpenAI→OpenRouter). Task 4 ✅ `secrets.py` (redacting Credentials). 6 tests pass total.
- **2026-06-21** — Task 2 ✅ `config.py` via pydantic-settings aliases (OPENROUTER, QA_MODEL, QA_HEADLESS). 2 tests pass.
- **2026-06-21** — Task 1 ✅ scaffold + deps installed (deepagents, langchain-openai, playwright+Chromium, fastapi, sse-starlette, pydantic-settings). Imports verified, pytest collects. git repo initialized in `qa-agent/`.
