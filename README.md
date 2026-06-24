# QA Agent

> Paste a URL. Get a report. No test scripts to write.

**qa-agent** is an autonomous AI QA tester that drives a real Chromium browser, exercises your web feature through its main flows, and streams a structured, evidence-backed report — live.

[![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-blue)](https://python.org)
[![Tests](https://img.shields.io/badge/tests-46%20passing-brightgreen)](tests/)
[![DeepAgents](https://img.shields.io/badge/powered%20by-DeepAgents-7c3aed)](#)
[![Playwright](https://img.shields.io/badge/browser-Playwright%20Chromium-43b02a)](#)

---

## What It Does

1. You provide a URL, optional login credentials, and an optional description of what to test
2. The agent navigates Chromium, snapshots the page, and plans which flows to cover
3. It works through each flow — **PERCEIVE → PLAN → ACT → VERIFY** — capturing screenshots and errors as evidence
4. A structured `QAReport` (JSON + interactive HTML) streams back to the web UI in real time

**No test scripts. No selectors. No setup beyond `pip install`.**

---

## Features

| | |
|---|---|
| 🤖 **AI-driven testing** | LLM reasons through UI flows; one snapshot → one action → verify |
| 🔐 **Deterministic auth + 2FA** | State-machine login, not agent-driven; zero LLM spend on credentials |
| 🛡️ **Non-destructive by default** | Guardrails enforce safety at the tool layer — not in prompts |
| 🔒 **Credential isolation** | Passwords never reach the LLM provider or appear in logs |
| 📡 **Live streaming** | Server-Sent Events deliver agent steps, tool calls, and screenshots as they happen |
| 📊 **Structured reports** | Pydantic-enforced `QAReport`: test case verdicts, defects ranked by severity, coverage gaps |
| 🔭 **Four-layer observability** | Console + disk artifacts + LangSmith traces + OpenRouter dashboard |
| 🎯 **Evidence required** | Every verdict must cite a screenshot, HTTP status, or console error |

---

## Architecture

```mermaid
flowchart TD
    UI["🌐 Web UI\nlocalhost:8000"]
    Server["FastAPI Server\napp.py"]
    Runner["Runner\nrunner.py"]
    Auth["Auth Flow\ncomplete_login()"]
    Agent["QA Agent\nDeepAgents + LangGraph"]
    Tools["Browser Tools\n9 async tools"]
    Browser["BrowserSession\nPlaywright Chromium"]
    Report["QAReport\nPydantic model"]
    Artifacts["Artifacts\nreport.json · report.html\nstep-NNN.png · run.log"]
    SSE["SSE Stream\n/events/{run_id}"]
    LangSmith["LangSmith\n(optional tracing)"]

    UI -->|"POST /run"| Server
    Server -->|"asyncio task"| Runner
    Runner -->|"optional pre-login"| Auth
    Auth --> Browser
    Runner -->|"build_agent()"| Agent
    Agent -->|"tool calls"| Tools
    Tools -->|"snapshot · click · navigate"| Browser
    Agent -->|"response_format=QAReport"| Report
    Report --> Artifacts
    Runner -->|"events queue"| SSE
    SSE -->|"live updates"| UI
    Artifacts -->|"GET /report/{run_id}"| UI
    Agent -.->|"auto-traced if key set"| LangSmith
```

---

## The Agent Loop

The agent follows a strict **PERCEIVE → PLAN → ACT → VERIFY** cycle. Snapshot refs go stale after any interaction — the agent must re-snapshot before the next action.

```mermaid
flowchart TD
    Start(["▶  run_qa()"])
    Snapshot["PERCEIVE\nsnapshot() → element list + screenshot"]
    Plan["PLAN\nreason: which element · which action · why"]
    Act["ACT\nclick / type_text / navigate\n— one action per cycle —"]
    Verify["VERIFY\nsnapshot() + screenshot()\nconsole_errors + failed_requests"]
    Verdict{"Flow\ncomplete?"}
    NextFlow["Next flow"]
    Done(["QAReport\nPASS · FAIL · BLOCKED · SKIPPED"])

    Start --> Snapshot
    Snapshot --> Plan
    Plan --> Act
    Act --> Verify
    Verify --> Verdict
    Verdict -->|"not yet"| Snapshot
    Verdict -->|"verdict reached"| NextFlow
    NextFlow -->|"more flows"| Snapshot
    NextFlow -->|"all done"| Done
```

---

## Authentication Flow

Login and 2FA are handled by a deterministic Python state machine — **not by the LLM**. This eliminates LLM spend on auth, prevents credential/code retries, and makes the flow auditable.

```mermaid
stateDiagram-v2
    [*] --> NavigateToURL

    NavigateToURL --> FeatureReady : no credentials
    NavigateToURL --> SubmitCredentials : credentials provided

    SubmitCredentials --> Wait : fill email + password form
    Wait --> CheckResult : 2.5 s grace period

    CheckResult --> FeatureReady : login success
    CheckResult --> Handle2FA : 2FA code required
    CheckResult --> LoginFailed : wrong password / account locked

    Handle2FA --> OpenWebmailTab : open 2nd browser tab
    OpenWebmailTab --> SignIntoWebmail : perform_login(webmail)
    SignIntoWebmail --> PollInbox : wait for inbox to render
    PollInbox --> ExtractCode : find verification email (regex)
    ExtractCode --> Enter2FACode : type code into app
    Enter2FACode --> FeatureReady : success

    FeatureReady --> [*]
    LoginFailed --> [*]
```

---

## Security Model

```mermaid
flowchart LR
    Input["User Input\nusername + password"]
    Memory["In-Memory Only\nBrowserSession"]
    LLM["LLM Provider\nOpenRouter"]
    LoginForm["Login Form\nPlaywright fill()"]
    Logs["Logs · Streams\npassword → *** in __repr__"]

    Input --> Memory
    Memory -->|"NEVER sent"| LLM
    Memory -->|"only"| LoginForm
    Memory --> Logs

    ClickTool["click(description)"]
    Guard{Guardrails\nclassify_action()}
    Allow["Execute action"]
    Block["Return BLOCKED"]

    ClickTool --> Guard
    Guard -->|"safe"| Allow
    Guard -->|"destructive\ndelete · archive · purge · wipe"| Block
    Guard -->|"outbound\nsend email · invite · share · pay"| Block
```

---

## Quick Start

**Prerequisites:** Python 3.10+, an [OpenRouter](https://openrouter.ai) API key.

```bash
# 1. Clone and install
git clone https://github.com/Enlaye/Zack-QA-Agent.git
cd qa-agent
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium

# 2. Configure
cp .env.example .env
# Edit .env — set OPENROUTER=sk-or-v1-...

# 3. Launch
python -m qa_agent
# → http://127.0.0.1:8000

# 4. Try the zero-cost demo (no login, no OpenRouter spend)
python scripts/demo_run.py
```

---

## Configuration

All settings are environment variables (or a `.env` file at the repo root).

| Variable | Default | Required | Description |
|---|---|---|---|
| `OPENROUTER` | — | ✅ | OpenRouter API key (`sk-or-v1-...`) |
| `QA_MODEL` | `openai/gpt-5.5` | | LLM model ID — any model on OpenRouter |
| `QA_HEADLESS` | `false` | | Run Chromium headlessly (`true`/`false`) |
| `QA_MAX_TOKENS` | `16000` | | Max tokens per LLM call |
| `QA_LOG_LEVEL` | `INFO` | | Verbosity: `DEBUG` · `INFO` · `WARNING` |
| `QA_WEBMAIL_URL` | `https://outlook.office.com/mail/` | | Webmail URL for email-based 2FA |
| `QA_IMAP_HOST` | `outlook.office365.com` | | IMAP host for email code polling |
| `QA_IMAP_PORT` | `993` | | IMAP port |
| `LANGSMITH_API_KEY` | — | | Enables LangSmith tracing (auto if set) |
| `LANGSMITH_PROJECT` | `qa-agent` | | LangSmith project name |
| `LANGSMITH_ENDPOINT` | — | | Self-hosted LangSmith endpoint |

---

## Usage

### Web UI

Open **http://127.0.0.1:8000** and fill in the form:

| Field | Required | Description |
|---|---|---|
| **Feature URL** | ✅ | The page to test — e.g. `https://app.example.com/dashboard` |
| **Username / Password** | | Triggers deterministic login before the agent starts |
| **Email / Email Password** | | Used to fetch 2FA codes from webmail (Outlook) |
| **Feature Brief** | | Describe what to test; agent defaults to crash-hunting if omitted |

Agent steps, tool calls, and screenshots appear live in the panel below the form. When the run finishes, click **View Report** for the full interactive HTML report.

### Demo — No OpenRouter Cost

```bash
python scripts/demo_run.py
```

Drives the agent against the local `fixtures/sample_app.html` page (a form with planted defects and triggered errors). Shows all four observability surfaces simultaneously.

### Verify Auth — No LLM Cost

```bash
PYTHONPATH=src python scripts/verify_auth.py
```

Runs the full deterministic login + email-2FA state machine in a visible browser with `DEBUG` logs. Use this to validate credentials before a paid QA run.

### Alternative Port

```bash
python -m uvicorn qa_agent.server.app:app --port 8765
```

---

## Project Structure

```
qa-agent/
├── src/qa_agent/               # Main package
│   ├── __main__.py             # Entry point: python -m qa_agent
│   ├── config.py               # Settings via pydantic-settings + .env
│   ├── model.py                # ChatOpenAI factory → OpenRouter endpoint
│   ├── secrets.py              # Credentials dataclass (password redacted in repr)
│   ├── guardrails.py           # classify_action() + is_allowed() permission gates
│   ├── prompts.py              # QA system prompt (PERCEIVE-PLAN-ACT-VERIFY)
│   ├── agent.py                # build_agent() — DeepAgents graph + tools + middleware
│   ├── runner.py               # run_qa(), stream_events(), _login(), artifact persistence
│   ├── obs.py                  # Logging setup + LangSmith tracing
│   ├── inbox.py                # Email OTP extraction (IMAP + regex)
│   │
│   ├── browser/                # Playwright automation layer
│   │   ├── session.py          # BrowserSession — lifecycle, element refs, console/network capture
│   │   ├── tools.py            # 9 async DeepAgents-compatible browser tools
│   │   ├── login.py            # perform_login() — fills email/password, handles two-step forms
│   │   ├── auth_flow.py        # complete_login() — full state machine incl. 2FA
│   │   ├── browser_email.py    # Webmail 2FA — 2nd tab, signs into Outlook, reads inbox
│   │   └── middleware.py       # ImageTrimMiddleware — keeps last 2 screenshots in context
│   │
│   ├── report/                 # Report generation
│   │   ├── schema.py           # QAReport, TestCase, Defect, Status, Severity (Pydantic)
│   │   ├── render.py           # Markdown renderer
│   │   └── html.py             # Interactive HTML report builder
│   │
│   └── server/                 # FastAPI web service
│       ├── app.py              # POST /run · GET /events/{id} · GET /report/{id} · GET /artifact
│       └── static/index.html   # Single-page form + live SSE log + screenshot viewer
│
├── tests/                      # 21 test modules, 46 tests
│   ├── conftest.py             # Session-scoped fixture HTTP server
│   └── test_*.py
│
├── fixtures/                   # Local HTML pages served during browser tests
│   ├── sample_app.html         # Form with planted defects + triggered errors
│   ├── login_app.html          # Single-page login flow
│   ├── clerk_2fa_app.html      # Email 2FA flow
│   ├── webmail.html            # Mock Outlook inbox
│   └── dashboard.html          # Post-login landing page
│
├── scripts/
│   ├── demo_run.py             # Agent demo vs fixtures (zero cost, zero login)
│   └── verify_auth.py          # Auth/2FA validation (zero LLM cost)
│
├── prompts/
│   └── codebase-brief-generator.md  # Drop into target repo to generate test brief
│
├── .env.example                # Config template — copy to .env
├── requirements.txt
└── pytest.ini                  # asyncio_mode=auto, browser marker
```

---

## Testing

```bash
# Fast deterministic tests — no browser, runs in seconds
pytest -m "not browser"

# Browser tests — launches real Chromium against local HTTP fixture server
pytest -m browser

# Full suite
pytest

# Single module with verbose output
pytest tests/test_guardrails.py -v
```

**How the fixture server works:** Browser tests are served over a real local HTTP server (not `file://` URLs). This means missing resources produce genuine 404 responses, validating that the error-capture pipeline catches real network failures.

**Before running browser tests for the first time:**

```bash
playwright install chromium
```

---

## Observability

Every run is captured across four independent channels — nothing is ephemeral.

| Channel | What's captured | Where to find it |
|---|---|---|
| **Console logs** | Per-step agent activity, auth flow, tool calls | `stderr` — verbosity via `QA_LOG_LEVEL` |
| **Per-run artifacts** | Full DEBUG log, all streamed events (JSONL), final report, step screenshots | `.runs/<thread_id>/` |
| **Central rolling log** | All runs, DEBUG, rotates at 5 MB × 5 backup files | `.runs/qa-agent.log` |
| **LangSmith traces** | Every LLM call, token count, latency, tool call graph | https://smith.langchain.com — auto-enabled if `LANGSMITH_API_KEY` is in `.env` |
| **OpenRouter dashboard** | Raw API requests + per-call cost | https://openrouter.ai/activity |

Tail all runs live:

```bash
tail -f .runs/qa-agent.log
```

Per-run artifact directory:

```
.runs/<thread_id>/
├── run.log          # Full DEBUG log for this run
├── events.jsonl     # All streamed events, one JSON per line
├── report.json      # Final QAReport (machine-readable)
├── report.html      # Interactive HTML report
└── step-NNN.png     # Screenshots at each agent step
```

---

## Report Schema

Every run produces a `QAReport` enforced by Pydantic and returned as the agent's `response_format`:

```python
class QAReport(BaseModel):
    url: str
    environment: str
    summary: str
    passed: int
    total: int
    test_cases: list[TestCase]   # status: PASS · FAIL · BLOCKED · SKIPPED
    defects: list[Defect]        # severity: CRITICAL · HIGH · MEDIUM · LOW
    coverage_gaps: list[str]

class TestCase(BaseModel):
    flow: str
    steps: list[Step]
    status: Status
    severity: Severity
    evidence: list[str]          # screenshot paths, console errors, HTTP statuses

class Defect(BaseModel):
    title: str
    severity: Severity
    description: str
    evidence: list[str]
```

Reports are saved as `report.json` (machine-readable) and `report.html` (interactive, self-contained) under `.runs/<thread_id>/`.

---

## Contributing

1. Fork and clone the repo
2. `pip install -r requirements.txt && playwright install chromium`
3. Write a failing test first, then implement (`pytest -m "not browser"` for fast feedback)
4. Run the full suite: `pytest`
5. Open a PR — describe what you tested and how

---

*Built with [DeepAgents](https://github.com/anthropics/deepagents), [Playwright](https://playwright.dev), [FastAPI](https://fastapi.tiangolo.com), and [OpenRouter](https://openrouter.ai).*
