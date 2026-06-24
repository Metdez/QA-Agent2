# Completed Work — Part 1: Foundation & Browser Engine

> Record of finished, tested, committed work. Companion: [COMPLETED-2-report-and-prompts.md](COMPLETED-2-report-and-prompts.md).
> Remaining work + agent assignments: [REMAINING-agent-assignments.md](REMAINING-agent-assignments.md).
> Live status: [../MISSION-CONTROL.md](../MISSION-CONTROL.md) · Full plan: [../../docs/superpowers/plans/2026-06-21-qa-tester-agent.md](../../docs/superpowers/plans/2026-06-21-qa-tester-agent.md)

**Covers:** Group A (Foundation, Tasks 1–4) + Group B (Browser tools, Tasks 5–8).
**Built by:** `python-pro` lens (inline). **Status:** ✅ all done, committed.
**Tests:** 11 unit/integration tests pass (8 non-browser + 3 browser).

---

## Group A — Foundation

| Task | File(s) | What it does | Tests |
|------|---------|--------------|-------|
| 1 | `requirements.txt`, `pytest.ini`, `.gitignore`, `src/qa_agent/__init__.py`, `tests/conftest.py` | Project scaffold. Deps + Chromium installed into the **workspace-root `.venv`**. `git init` in `qa-agent/`. `conftest.py` puts `src/` on `sys.path`. | pytest collects |
| 2 | `src/qa_agent/config.py` | `Settings` (pydantic-settings). Env via aliases: `OPENROUTER`→`openrouter_key`, `QA_MODEL`→`model` (default `openai/gpt-5.5`), `QA_HEADLESS`→`headless`. Also `openrouter_base_url`, `artifacts_dir` (`.runs/`), `allow_destructive`, `allow_outbound` (both default False). Loads workspace-root `.env`. | 2 |
| 3 | `src/qa_agent/model.py` | `build_model(settings)` → `ChatOpenAI(model, base_url=OpenRouter, api_key, temperature=0)`. **Pre-initialized instance** so requests hit OpenRouter chat-completions, not OpenAI Responses API. | 1 |
| 4 | `src/qa_agent/secrets.py` | `Credentials` dataclass with a **redacting `__repr__`** (password never printed) + `redact(text, creds)` to scrub the password from any string. | 3 |

**Key decisions baked in:** model id is swappable via `QA_MODEL`; guardrail opt-ins (`allow_destructive`/`allow_outbound`) default to False; secrets never serialize their password.

---

## Group B — Browser tools

| Task | File(s) | What it does | Tests |
|------|---------|--------------|-------|
| 5 | `src/qa_agent/guardrails.py` | `classify_action(description)` → `"destructive"` / `"outbound"` / `"safe"` by keyword; `is_allowed(type, settings)` gates on the opt-in flags. Blocks deletes & outbound comms by default. | 5 |
| 6 | `fixtures/sample_app.html` | Deterministic offline test page: a "Create automation" button, a "Trigger error" button (fires a console error + a fetch to a missing path → real HTTP 404), a text input, a result paragraph. | — |
| 7 | `src/qa_agent/browser/session.py` | `BrowserSession`: owns the Playwright `async_api` lifecycle (Chromium launch/context/page), captures **console errors/warnings** and **failed requests (HTTP ≥ 400)** via event handlers, and writes numbered screenshots to the run's artifacts dir. | 1 (browser) |
| 8 | `src/qa_agent/browser/tools.py` | `make_browser_tools(session, settings)` → 7 DeepAgents-compatible `StructuredTool`s: `navigate`, `click` (**guardrail-enforced** — refuses destructive/outbound), `type_text`, `read_text`, `screenshot`, `get_console_errors`, `get_failed_requests`. | 2 (browser) |

**Deviation from plan (intentional):** browser tests serve `fixtures/` over a **real local HTTP server** (pytest fixture `fixture_base_url` in `conftest.py`) instead of `file://`. On `file://`, a failed `fetch` does not emit an HTTP response with a status, so the network-capture assertion would be meaningless; over HTTP the missing path returns a genuine 404 that `BrowserSession` captures. This makes the test faithful to production behavior.

---

## How to verify this part
```bash
cd "/Users/zackhanna/Desktop/QA Tester/qa-agent"
../.venv/bin/pytest tests/test_config.py tests/test_model.py tests/test_secrets.py tests/test_guardrails.py -q          # 11 non-browser... (see part 2 for report tests)
../.venv/bin/pytest tests/test_browser_tools.py -m browser -q                                                          # 3 browser tests (real Chromium)
```

## Commits (in `qa-agent/` git repo)
- `scaffold qa-agent package and deps`
- `settings loaded from root .env with QA_* overrides`
- `ChatOpenAI model factory pointed at OpenRouter`
- `in-memory credentials with password redaction`
- `non-destructive action guardrails`
- `BrowserSession + console/network capture; HTTP fixture server in tests`
- `Playwright browser tools for DeepAgents with tool-level guardrails`
