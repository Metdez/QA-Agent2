"""Demo run — drive the QA agent against the local HTML fixture so you can SEE what
every observability surface looks like, with no Enlaye / login / 2FA involved:

  • console logs  -> stderr  (the `qa_agent` logger: run lifecycle + each model msg + tool call)
  • streamed events -> stdout (the exact dicts the live-view SSE UI consumes)
  • LangSmith trace -> smith.langchain.com (deep agent internals: every LLM + tool + graph step)
  • artifacts      -> qa-agent/.runs/<thread_id>/ (screenshots the agent captured)

Run:  PYTHONPATH=qa-agent/src .venv/bin/python qa-agent/scripts/demo_run.py
"""
import asyncio
import functools
import http.server
import json
import socketserver
import threading
from pathlib import Path

from qa_agent.config import Settings
from qa_agent.runner import run_qa

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"


def serve_fixtures() -> tuple[str, socketserver.TCPServer]:
    """Serve fixtures/ over real HTTP (so the #boom button's /__missing__ fetch 404s for real)."""
    handler = functools.partial(
        type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}),
        directory=str(FIXTURES),
    )
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{httpd.server_address[1]}", httpd


async def main() -> None:
    settings = Settings()  # reads workspace-root .env: OPENROUTER, LANGSMITH_*, QA_*
    settings.headless = True            # no visible browser window for a captured demo
    settings.log_level = "DEBUG"        # richest console logs

    base, httpd = serve_fixtures()
    url = f"{base}/sample_app.html"
    brief = (
        "This page should let a user create an automation and enter a name. "
        "The 'Trigger error' button is suspicious — verify it doesn't break the page."
    )

    print(f"\n{'='*70}\nDEMO RUN -> {url}\nproject={settings.langsmith_project} "
          f"tracing={'on' if settings.langsmith_api_key else 'OFF'}\n{'='*70}\n", flush=True)

    try:
        # Wall-clock guard so a model loop can't run up cost on this tiny fixture.
        async def consume() -> None:
            async for ev in run_qa(url, brief, None, settings):
                t = ev.get("type")
                if t in ("message", "tool"):
                    label = ev.get("name", "model")
                    body = ev.get("content") or ev.get("output") or ""
                    print(f"  [EVENT {t:7}] {label}: {str(body)[:200]}", flush=True)
                else:
                    print(f"  [EVENT {t}] {json.dumps({k: v for k, v in ev.items() if k != 'type'})[:200]}", flush=True)
        await asyncio.wait_for(consume(), timeout=240)
    except asyncio.TimeoutError:
        print("\n  [demo] stopped after 240s wall-clock guard.", flush=True)
    finally:
        httpd.shutdown()

    runs = sorted(
        (p for p in settings.artifacts_dir.glob("*") if p.is_dir()),
        key=lambda p: p.stat().st_mtime, reverse=True,
    )
    if runs:
        latest = runs[0]
        shots = list(latest.glob("*.png"))
        print(f"\n{'='*70}\nARTIFACTS -> {latest}  ({len(shots)} screenshot(s))", flush=True)
    print(f"TRACE -> https://smith.langchain.com  (project: {settings.langsmith_project})\n{'='*70}", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
