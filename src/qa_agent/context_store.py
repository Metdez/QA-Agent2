import os
import tempfile

from qa_agent.config import Settings
from qa_agent.obs import get_logger

log = get_logger(__name__)


def load_master_context(settings: Settings) -> str:
    """Read the persisted master context. Returns "" if the file is absent OR unreadable.

    Best-effort and non-fatal: a context-load failure must never abort a QA run.

    Args:
        settings: Application settings containing the context_file path.

    Returns:
        The file contents as a string, or "" if the file does not exist or cannot be read.
    """
    path = settings.context_file
    try:
        return path.read_text(encoding="utf-8")
    except FileNotFoundError:
        return ""
    except Exception as exc:  # unreadable / wrong type must not break a run
        log.warning("could not read master context at %s: %s", path, exc)
        return ""


def save_master_context(settings: Settings, text: str) -> None:
    """Persist master context atomically.

    Writes to a temp file in the same directory, then os.replace() onto the target
    so a crash mid-write cannot truncate the file future runs read.

    Args:
        settings: Application settings containing the context_file path.
        text: The context string to persist.

    Raises:
        OSError: If the write or atomic replace fails (temp file is cleaned up first).
    """
    path = settings.context_file
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(text)
        os.replace(tmp, path)
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise
