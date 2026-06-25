"""Steel Cloud client — thin async wrapper over the sync `steel` SDK.

Steel hosts the remote browser; we connect Playwright to SteelSession.connect_url over CDP
and embed SteelSession.debug_url for the live view. anyio-wrapped so blocking SDK calls
don't stall the event loop (mirrors store/supabase_store.py)."""
from dataclasses import dataclass

import anyio
from steel import Steel

from qa_agent.obs import get_logger

log = get_logger(__name__)


@dataclass
class SteelSession:
    id: str
    connect_url: str   # constructed wss URL (carries apiKey) — for connect_over_cdp
    debug_url: str     # unauthenticated viewer/player — embed in an <iframe>


def _client(api_key: str, base: str) -> Steel:
    return Steel(steel_api_key=api_key, base_url=base) if base else Steel(steel_api_key=api_key)


async def create_session(*, api_key: str, base: str) -> SteelSession:
    def _do() -> SteelSession:
        s = _client(api_key, base).sessions.create()
        connect_url = f"wss://connect.steel.dev?apiKey={api_key}&sessionId={s.id}"
        return SteelSession(id=s.id, connect_url=connect_url, debug_url=s.debug_url)
    return await anyio.to_thread.run_sync(_do)


async def release_session(session_id: str, *, api_key: str, base: str) -> None:
    def _do() -> None:
        _client(api_key, base).sessions.release(session_id)
    try:
        await anyio.to_thread.run_sync(_do)
    except Exception as exc:  # idempotent: finally + sweep_orphans may both call this
        log.warning("steel release_session %s failed (ignored): %s", session_id[:8], exc)
