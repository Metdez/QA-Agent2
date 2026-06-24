"""Observability: console logs + persistent disk logs + LangSmith tracing.

Every run is recorded three ways so you can always see what happened, after the fact:

1. `configure_logging()` — a concise stderr handler (honours `QA_LOG_LEVEL`) PLUS a detailed
   rotating file handler. The file (`<artifacts>/qa-agent.log`) ALWAYS captures DEBUG, so the
   on-disk record is the verbose one regardless of console verbosity. This is the single place
   to tail every run's logs. Passwords are never passed to log calls; codes are masked.

2. `add_run_log_file()` / `remove_run_log_file()` — a per-run DEBUG file handler writing
   `<run_dir>/run.log`, so each run keeps a self-contained log next to its screenshots,
   `events.jsonl`, and `report.json`.

3. `enable_tracing()` — if a LangSmith API key is present, export the standard LANGSMITH_*
   env vars so LangGraph/DeepAgents auto-traces every LLM + tool + graph step to
   smith.langchain.com. No code in the agent path changes; LangChain reads env. If no key is
   set it logs a loud warning, so a silently-untraced run never goes unnoticed.
"""

import logging
import os
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path

_FILE_FMT = logging.Formatter(
    "%(asctime)s %(levelname)-5s %(name)s | %(message)s", datefmt="%Y-%m-%d %H:%M:%S"
)
_CONSOLE_FMT = logging.Formatter(
    "%(asctime)s %(levelname)-5s %(name)s | %(message)s", datefmt="%H:%M:%S"
)


def _is_console(h: logging.Handler) -> bool:
    return isinstance(h, logging.StreamHandler) and not isinstance(h, logging.FileHandler)


def configure_logging(level: str = "INFO", log_dir: Path | str | None = None) -> None:
    """Attach a concise stderr handler + a detailed rotating file handler to the `qa_agent`
    logger tree. Idempotent (checks existing handlers, so it's safe to call once per run).

    The console honours `level`; the central file always captures DEBUG.
    """
    root = logging.getLogger("qa_agent")
    root.setLevel("DEBUG")  # let handlers filter; the file wants everything
    root.propagate = False

    if not any(_is_console(h) for h in root.handlers):
        console = logging.StreamHandler(sys.stderr)
        console.setFormatter(_CONSOLE_FMT)
        root.addHandler(console)
    for h in root.handlers:
        if _is_console(h):
            h.setLevel(level.upper())

    if log_dir is not None and not any(getattr(h, "_qa_central", False) for h in root.handlers):
        log_dir = Path(log_dir)
        log_dir.mkdir(parents=True, exist_ok=True)
        central = RotatingFileHandler(
            log_dir / "qa-agent.log", maxBytes=5_000_000, backupCount=5, encoding="utf-8"
        )
        central.setLevel("DEBUG")
        central.setFormatter(_FILE_FMT)
        central._qa_central = True  # tag so we don't add a second one
        root.addHandler(central)


def add_run_log_file(run_dir: Path | str) -> logging.Handler:
    """Attach a per-run DEBUG file handler writing `<run_dir>/run.log`. Returns the handler
    so the caller detaches it with `remove_run_log_file` when the run ends."""
    run_dir = Path(run_dir)
    run_dir.mkdir(parents=True, exist_ok=True)
    handler = logging.FileHandler(run_dir / "run.log", encoding="utf-8")
    handler.setLevel("DEBUG")
    handler.setFormatter(_FILE_FMT)
    logging.getLogger("qa_agent").addHandler(handler)
    return handler


def remove_run_log_file(handler: logging.Handler) -> None:
    logging.getLogger("qa_agent").removeHandler(handler)
    handler.close()


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)


def mask_code(code: str) -> str:
    """Mask a one-time code for logs: keep first + last digit only (e.g. 246810 -> 2****0)."""
    if not code:
        return "(none)"
    return code[0] + "*" * max(len(code) - 2, 0) + code[-1] if len(code) >= 2 else "***"


def enable_tracing(settings) -> bool:
    """Turn on LangSmith tracing if an API key is configured. Returns True if enabled.

    LangChain/LangGraph read these from os.environ at call time, so exporting them here —
    before the graph runs — is enough; the agent code is untouched.
    """
    key = getattr(settings, "langsmith_api_key", "")
    if not key:
        get_logger("qa_agent.obs").warning(
            "LangSmith tracing OFF — no LANGSMITH_API_KEY in .env; this run will NOT appear "
            "in LangSmith. Add the key to .env to trace every run."
        )
        return False
    os.environ["LANGSMITH_TRACING"] = "true"
    os.environ["LANGSMITH_API_KEY"] = key
    os.environ["LANGSMITH_PROJECT"] = getattr(settings, "langsmith_project", "qa-agent")
    if getattr(settings, "langsmith_endpoint", ""):
        os.environ["LANGSMITH_ENDPOINT"] = settings.langsmith_endpoint
    get_logger("qa_agent.obs").info(
        "LangSmith tracing ON — project=%s", os.environ["LANGSMITH_PROJECT"]
    )
    return True


def _reset_for_tests() -> None:
    """Detach all `qa_agent` handlers — test-only, to isolate logging state between tests."""
    root = logging.getLogger("qa_agent")
    for h in list(root.handlers):
        root.removeHandler(h)
        h.close()
