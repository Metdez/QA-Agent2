# QA Tester Agent (POC)

Autonomous browser QA: paste a URL (+ optional login + brief), get a structured,
evidence-backed report — streamed live.

## Setup (uses the workspace-root `.venv` + `.env`)
```bash
.venv/bin/pip install -r qa-agent/requirements.txt
.venv/bin/playwright install chromium
```
`.env` must contain `OPENROUTER=<key>`. Optional: `QA_MODEL` (default `openai/gpt-5.5`),
`QA_HEADLESS=true`, `QA_LOG_LEVEL=DEBUG` (verbose step-by-step login/2FA logging).

## Observability

Every run is recorded four ways — nothing is ephemeral:

**1. Console logs.** Each run prints what it's doing to stderr — each agent tool call plus the
full deterministic login/2FA flow (form fill, webmail sign-in, each inbox poll, code entry).
Set `QA_LOG_LEVEL=DEBUG` for the most detail. Passwords are never logged; codes are masked.

**2. Persistent disk logs + evidence.** Every run writes a self-contained bundle to
`.runs/<thread_id>/` (gitignored):
| File | What's in it |
|------|--------------|
| `run.log` | the full **DEBUG** log for that run (detailed regardless of `QA_LOG_LEVEL`) |
| `events.jsonl` | every streamed event (model messages + tool calls + result), one JSON per line |
| `report.json` | the final structured `QAReport` |
| `step-NNN.png` | screenshots the agent captured at each step |

There's also a **central rolling log** at `.runs/qa-agent.log` (all runs, DEBUG, rotates at
5 MB × 5) — the one place to `tail -f` across every run:
```bash
tail -f qa-agent/.runs/qa-agent.log
```

**3. LangSmith (LLM tracing).** Auto-traces every model call, tool call, token count, and
latency — including the DeepAgents middleware stack — whenever a key is in `.env` (no code
changes). Runs land in the `LANGSMITH_PROJECT` project at https://smith.langchain.com:
```
LANGSMITH_API_KEY=<key from smith.langchain.com → Settings>
LANGSMITH_PROJECT=QA-Tester
```
If the key is missing, the run logs a loud `LangSmith tracing OFF` warning so an untraced run
never goes unnoticed. (Self-hosted? also set `LANGSMITH_ENDPOINT`.)

**4. OpenRouter activity.** For a zero-setup view of raw API calls + cost per request, see
https://openrouter.ai/activity (tied to the `OPENROUTER` key).

**See it all at once:** `PYTHONPATH=qa-agent/src .venv/bin/python qa-agent/scripts/demo_run.py`
drives one real run against the local fixture (no Enlaye/login) and prints every surface.

## Verify auth without LLM cost
```bash
cd qa-agent && PYTHONPATH=src ../.venv/bin/python scripts/verify_auth.py
```
Runs the real login + email-2FA flow against Enlaye in a visible browser with DEBUG logs —
no OpenRouter spend. Reads credentials from `qa-agent/logins.md`.

## Run
```bash
PYTHONPATH=qa-agent/src .venv/bin/python -m qa_agent
```
Open http://127.0.0.1:8000, paste a URL, click **Run QA**.
(If port 8000 is already in use on your machine, run uvicorn directly on another port:
`PYTHONPATH=qa-agent/src .venv/bin/python -m uvicorn qa_agent.server.app:app --port 8765`.)

## Test
```bash
cd qa-agent
../.venv/bin/pytest -m "not browser"     # fast, deterministic
../.venv/bin/pytest -m browser           # launches real Chromium against local fixtures
```
