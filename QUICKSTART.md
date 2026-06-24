# QA Agent — Quickstart

The fastest way to get set up is to paste the prompt below directly into Claude Code, Cursor, or any AI coding agent. It will handle everything.

**The only thing you need before starting:** an OpenRouter API key.
Get one free at [openrouter.ai](https://openrouter.ai) → sign up → Keys → Create key.

---

## Paste this into your AI agent

```
Please set up the QA Agent project so I can run it locally. Follow these steps in order and tell me when each one is done or if anything fails.

---

CONTEXT: What this project is
An autonomous AI QA tester. It drives a real browser, tests a web app, and produces a structured report. It runs as a local web server — once set up, you open http://127.0.0.1:8000, paste in a URL, and click Run QA.

---

STEP 1 — Confirm Python 3.11+ is installed
Run: python3 --version
If the version is below 3.11, stop and tell me — I need to upgrade Python first.

---

STEP 2 — Confirm we're in the right folder
The project folder is called `qa-agent/`. Make sure you're working inside it.
Run: pwd
The path should end in `/qa-agent`. If not, cd into it before continuing.

---

STEP 3 — Create the virtual environment
The .venv must live ONE LEVEL ABOVE qa-agent/ (at the parent/workspace level, not inside the project).
Run from inside qa-agent/:
  python3 -m venv ../.venv

If ../.venv already exists, skip this step.

---

STEP 4 — Install Python dependencies
Run from inside qa-agent/:
  ../.venv/bin/pip install --upgrade pip
  ../.venv/bin/pip install -r requirements.txt

This installs: FastAPI, Playwright, LangChain, DeepAgents, Pydantic, and supporting libs.

---

STEP 5 — Install the browser Playwright will drive
Run:
  ../.venv/bin/playwright install chromium

This downloads a Chromium browser (~150 MB). It only needs to run once. It may take a minute.

---

STEP 6 — Create the .env file
Run:
  cp .env.example .env

Then open .env and replace the placeholder on the OPENROUTER line with my actual API key.
Ask me for my OpenRouter key now if I haven't already given it to you.

The final .env should look like:
  OPENROUTER=sk-or-v1-xxxxxxxxxxxxxxxx

Everything else in .env is optional — leave it commented out for now.

---

STEP 7 — Verify the server starts
Run:
  PYTHONPATH=src ../.venv/bin/python -m qa_agent

It should print something like "Uvicorn running on http://127.0.0.1:8000".
Once you see that, kill it with Ctrl+C and confirm it worked.

---

STEP 8 — Run the fast unit tests to confirm everything is wired up
Run:
  ../.venv/bin/pytest -m "not browser"

All tests should pass. If any fail, show me the error output.

---

Once all 8 steps are done, tell me — then I'll start the server and open http://127.0.0.1:8000 to run my first test.
```

---

Once your agent says setup is complete, run the server:

```bash
PYTHONPATH=src ../.venv/bin/python -m qa_agent
```

Then open **http://127.0.0.1:8000**, paste in any URL, and click **Run QA**.
