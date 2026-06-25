# Remaining Work — Agent Assignments (step by step)

> Work order for finishing the QA Tester Agent. Each task names the **`.claude` agent**
> best suited to it, why, its dependencies, and step-by-step actions. Full code for every
> step lives in the plan: [../../docs/superpowers/plans/2026-06-21-qa-tester-agent.md](../../docs/superpowers/plans/2026-06-21-qa-tester-agent.md).
> Completed work: [COMPLETED-1](COMPLETED-1-foundation-and-browser.md) · [COMPLETED-2](COMPLETED-2-report-and-prompts.md). Live status: [../MISSION-CONTROL.md](../MISSION-CONTROL.md).

**Where we are:** the entire deterministic core is built and tested (19 tests passing). What
remains is wiring the agent loop, the runner, the live-view server/UI, and the integration/demo.

---

## Dispatch order & parallelism

```
Wave 3 ── Task 12  (ai-engineer)            ← depends only on completed work; do first
Wave 4 ── Task 13 + 14  (backend-developer) ← Task 14 imports build_agent from Task 12
Wave 5 ── Task 15  (fastapi-developer)      ← needs the runner
          Task 16  (fastapi-developer)      ← needs Task 15
          Task 17  (technical-writer)       ← can start once run cmd is stable (after 15)
Wave 6 ── Task 19  (test-automator)         ← after all code lands
Final  ── Task 20  (HUMAN: Zack)            ← manual; gated on 2 flags
```
Task 13's `stream_events`/`build_input` are technically independent of Task 12 and *could* be parallelized, but keeping the runner (13+14) as one backend unit after Task 12 is simpler and avoids churn.

## Orchestration rules (apply to every dispatched agent)
1. **TDD, follow the plan's code exactly** for each task (write failing test → confirm fail → implement → confirm pass).
2. Use `../.venv/bin/pytest` from inside `qa-agent/`. Deps already installed; never create a venv.
3. **Do not `git commit`** — the orchestrator verifies tests, commits, and updates [MISSION-CONTROL.md](../MISSION-CONTROL.md) between tasks.
4. Touch only the files listed for your task.
5. Return a short report: files changed, exact pytest output, any deviation + why.

---

## Task 12 — Agent assembly  ·  Agent: **`ai-engineer`**
**Why this agent:** it's the end-to-end AI-systems specialist — model wiring, tool binding, and structured-output assembly are its core competency.
**Depends on:** model.py ✅, browser/tools.py ✅, prompts.py ✅, report/schema.py ✅.
**Files:** create `src/qa_agent/agent.py`; **append** the agent-build test to `tests/test_agent_build.py` (do not overwrite the existing prompt test).
**Steps:**
1. Append `test_agent_builds_with_browser_tools` (browser-marked) from plan Task 12 Step 1.
2. Run it → fails (no `qa_agent.agent`).
3. Implement `build_agent(session, settings)` → `create_deep_agent(model=build_model(settings), tools=make_browser_tools(...), system_prompt=QA_SYSTEM_PROMPT, response_format=QAReport, checkpointer=InMemorySaver())`.
4. **Watch-out:** confirm the `InMemorySaver` import path against the installed `langgraph` (`../.venv/bin/python -c "from langgraph.checkpoint.memory import InMemorySaver"`); fall back to `MemorySaver as InMemorySaver` if needed.
5. Run → pass.
**Verify:** `../.venv/bin/pytest tests/test_agent_build.py -m browser -v`
**Commit (orchestrator):** `feat: assemble DeepAgents QA agent (ai-engineer)`

---

## Task 13 — Runner: event shaping  ·  Agent: **`backend-developer`**
**Why this agent:** pure async server-side stream handling — turning a LangGraph update stream into UI-friendly events.
**Depends on:** nothing new (consumes an agent object at runtime; `stream_events`/`build_input` are standalone).
**Files:** create `src/qa_agent/runner.py`; create `tests/test_runner.py`.
**Steps:**
1. Write `test_stream_events_emits_step_and_tool` with a stub agent (plan Task 13 Step 1).
2. Run → fail.
3. Implement `stream_events(agent, agent_input, thread_id)` (consumes `agent.astream(..., stream_mode="updates")`, yields `{"type":"message"|"tool", ...}`, marks `.png` outputs as screenshots) and `build_input(url, brief)`.
4. Run → pass.
**Verify:** `../.venv/bin/pytest tests/test_runner.py -v`
**Commit:** `feat: runner shapes graph updates into live-view events (backend-developer)`

## Task 14 — Runner: orchestration + login  ·  Agent: **`backend-developer`** (same session)
**Why:** continues the async orchestration; adds browser-session lifecycle + a best-effort generic login that **never logs the password**.
**Depends on:** Task 12 (`build_agent`), Task 13, browser/session.py ✅, secrets.py ✅.
**Files:** append `run_qa(...)` + `_login(...)` to `src/qa_agent/runner.py`; append test to `tests/test_runner.py`.
**Steps:**
1. Append `test_run_qa_streams_and_closes` (browser-marked, injected stub agent factory) — plan Task 14 Step 1.
2. Run → fail.
3. Implement `run_qa(url, brief, creds, settings, agent_factory=build_agent)` (start session → optional `_login` → stream events → always `stop()` + emit `run_finished`) and `_login`.
4. Run → pass.
**Verify:** `../.venv/bin/pytest tests/test_runner.py -m browser -v`
**Commit:** `feat: run_qa orchestration with optional login + cleanup (backend-developer)`

---

## Task 15 — FastAPI + SSE server  ·  Agent: **`fastapi-developer`**
**Why this agent:** exact-fit — async FastAPI, SSE streaming, background tasks.
**Depends on:** Task 14 (`run_qa`).
**Files:** create `src/qa_agent/server/__init__.py`, `src/qa_agent/server/app.py`; create `tests/test_server.py`.
**Steps:**
1. Write `test_run_then_stream` + `test_index_served` (stubs `run_qa`) — plan Task 15 Step 2.
2. Run → fail.
3. Implement `app`: `POST /run` (spawns a background task feeding an `asyncio.Queue`, returns `run_id`) and `GET /events/{run_id}` (`EventSourceResponse` draining the queue). Mount `/static`.
4. Run → pass. (`test_index_served` needs Task 16's `index.html`; create that file first if running standalone.)
**Verify:** `../.venv/bin/pytest tests/test_server.py -v`
**Commit:** `feat: FastAPI server with POST /run and SSE /events (fastapi-developer)`

## Task 16 — Live-view page + artifact route  ·  Agent: **`fastapi-developer`** (opt: `frontend-developer` for UI polish)
**Why:** the artifact route is server-side; the page is a thin single-file client. Keep one owner; `frontend-developer` optional if you want richer UX.
**Depends on:** Task 15.
**Files:** create `src/qa_agent/server/static/index.html`; append the **guarded** `GET /artifact` route to `server/app.py` (only serves files under `artifacts_dir`).
**Steps:** write `index.html` (form → `POST /run` → `EventSource` → render step log + screenshot thumbnails) and the artifact route from plan Task 16. Then run the **full non-browser suite** to confirm no regressions.
**Verify:** `../.venv/bin/pytest -m "not browser" -v`
**Commit:** `feat: live-view single page + guarded artifact route (fastapi-developer)`

---

## Task 17 — Entry point + README  ·  Agent: **`technical-writer`**
**Why this agent:** the substance is clear run/setup docs; the entry point is a 6-line uvicorn launcher.
**Depends on:** Task 15 (run command stable).
**Files:** create `src/qa_agent/__main__.py` (uvicorn launcher on `127.0.0.1:8000`) and `qa-agent/README.md` (setup with root `.venv` + `.env`, run, test commands) — both from plan Task 17.
**Verify:** `PYTHONPATH=qa-agent/src .venv/bin/python -c "from qa_agent.server.app import app; print('app ok')"`
**Commit:** `feat: uvicorn entry point + README (technical-writer)`

---

## Task 19 — Full suite green  ·  Agent: **`test-automator`**
**Why this agent:** owns end-to-end test health; closes any integration cracks the unit tests missed (import paths, async fixtures, SSE edge cases).
**Depends on:** all code tasks.
**Steps:** run `../.venv/bin/pytest -m "not browser" -v` and `../.venv/bin/pytest -m browser -v`; fix any failures at the source (not by weakening tests); confirm both suites green.
**Commit:** `test: full suite green (test-automator)`

---

## Task 20 — Manual smoke test vs Enlaye  ·  **HUMAN: Zack** (opt: `qa-expert` preps the runbook)
**Not an agent task** — asserting on live-model + live-site behavior isn't a unit test. Run it with Zack present.
**Gates (verify FIRST, or stop — out of scope for POC):**
1. Laptop can reach Enlaye **pre-prod** (VPN/network)?
2. Pre-prod is **2FA-free** right now? (Phone 2FA lands ~2 weeks out and breaks automated login.)
**Steps:** start the server (`QA_HEADLESS=false` to watch) → paste the Enlaye **Automations** URL (org-UUID form) + optional brief (from `prompts/codebase-brief-generator.md`) + login → confirm the live view streams steps + screenshots, the agent stays non-destructive, and a `QAReport` renders with per-flow status, ranked defects, and coverage gaps. Capture the report; log any tool/prompt gaps for a follow-up iteration.
**Optional:** `qa-expert` can pre-write the smoke-test checklist and expected-outcomes runbook.

---

## Agent roster used (from the `.claude` catalog)
| Agent | Tasks | Reason |
|-------|-------|--------|
| `ai-engineer` | 12 | End-to-end AI system assembly (model + tools + structured output) |
| `backend-developer` | 13, 14 | Async server-side orchestration & stream shaping |
| `fastapi-developer` | 15, 16 | FastAPI + SSE specialist (live view) |
| `technical-writer` | 17 | Setup/run documentation |
| `test-automator` | 19 | End-to-end test health |
| `frontend-developer` | 16 (optional) | Live-view UI polish |
| `qa-expert` | 20 (optional) | Smoke-test runbook |
| HUMAN (Zack) | 20 | Live demo against Enlaye |
