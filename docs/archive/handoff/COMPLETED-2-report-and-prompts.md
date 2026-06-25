# Completed Work — Part 2: Report & Prompts

> Record of finished, tested, committed work. Companion: [COMPLETED-1-foundation-and-browser.md](COMPLETED-1-foundation-and-browser.md).
> Remaining work + agent assignments: [REMAINING-agent-assignments.md](REMAINING-agent-assignments.md).
> Live status: [../MISSION-CONTROL.md](../MISSION-CONTROL.md) · Full plan: [../../docs/superpowers/plans/2026-06-21-qa-tester-agent.md](../../docs/superpowers/plans/2026-06-21-qa-tester-agent.md)

**Covers:** Group C (Report, Tasks 9–10) + Agent-brain prompts (Task 11) + Brief generator (Task 18).
**Built by:** `python-pro` (report) and `prompt-engineer` (prompts) — **dispatched as real `.claude` subagents**, output verified by the orchestrator.
**Status:** ✅ all done, committed. **Tests:** 5 tests pass (all non-browser).

---

## Group C — Report

| Task | File(s) | What it does | Tests |
|------|---------|--------------|-------|
| 9 | `src/qa_agent/report/schema.py` | Pydantic models used as the agent's `response_format`: `Severity` (critical/high/medium/low), `Status` (Pass/Fail/Blocked/Skipped), `Step` (action/expected/actual/status), `TestCase` (flow/steps/status/severity/evidence), `Defect` (title/severity/description/evidence), `QAReport` (url/environment/summary/passed/total/test_cases/defects/coverage_gaps). | 1 |
| 10 | `src/qa_agent/report/render.py` | `render_markdown(report)` → human-readable report: header (URL, env, **X/Y flows passed**), per-flow steps with expected-vs-actual, **defects ranked most-severe-first**, coverage gaps. | 2 |

Built by **`python-pro`**. No deviations from plan. (A cosmetic pytest "cannot collect TestCase" warning is silenced via a `filterwarnings` entry in `pytest.ini` — `TestCase` is a Pydantic model, not a test class.)

---

## Agent brain — prompts (the parts that scope/steer the run)

| Task | File(s) | What it does | Tests |
|------|---------|--------------|-------|
| 11 | `src/qa_agent/prompts.py` | `QA_SYSTEM_PROMPT` — the agent's operating doctrine. Sectioned: **Core policy / Non-destructive / Evidence / Crash detection / Scoped-vs-unscoped / Report structure.** Encodes: no deletes or outbound comms; every verdict backed by screenshot/console/HTTP status; check `get_failed_requests` (5xx = critical) then `get_console_errors` then `screenshot`; judge against the brief if present, else fall back to crash/5xx/console/broken-UI detection. | 1 |
| 18 | `prompts/codebase-brief-generator.md` | A **repo-resident prompt** (run in Claude Code inside the target/Enlaye repo) that reads the feature's source and emits a scoped **feature brief**: Feature URL, Main flows, Expected behavior, Preconditions, Out-of-scope/do-not-touch, Non-destructive note. Includes a "how to read the code" trace path and a brief-quality bar. | 1 |

Built by **`prompt-engineer`**. Wording was upgraded beyond the plan baseline (explicit decision hierarchy in the system prompt; a quality bar + code-trace guidance in the brief generator) while preserving all behavior the tests assert.

> Note: `tests/test_agent_build.py` currently holds **only** the system-prompt test. The agent-construction test is appended in **Task 12** (remaining work).

---

## How to verify this part
```bash
cd "/Users/zackhanna/Desktop/QA Tester/qa-agent"
../.venv/bin/pytest tests/test_report_schema.py tests/test_report_render.py tests/test_agent_build.py tests/test_brief_prompt.py -q   # 5 pass
# Or the whole non-browser suite (16 pass across both completed parts):
../.venv/bin/pytest -m "not browser" -q
```

## Commits (in `qa-agent/` git repo)
- `QAReport schema + severity-ranked Markdown renderer (python-pro)`
- `QA system prompt + codebase brief generator (prompt-engineer)`

---

## Aggregate status after Parts 1 & 2
- **Tests:** 16 non-browser + 3 browser = **19 passing.**
- **Done:** the entire deterministic core — config, model wiring, secrets, guardrails, browser engine + tools, report schema/renderer, system prompt, brief generator.
- **Not yet built:** the agent assembly that ties tools+prompt+report together, the runner, the live-view server/UI, and the integration/demo. → see [REMAINING-agent-assignments.md](REMAINING-agent-assignments.md).
