"""Tests for Task 6: Steel session wiring in run_qa."""
import pytest
import qa_agent.runner as runner
from qa_agent.config import Settings
from qa_agent.store.local import LocalContextStore
from qa_agent.auth import DEFAULT_ORG_ID


class _SpyRunStore:
    def __init__(self):
        self.steel_calls = []

    async def create_run(self, rec): ...
    async def finish_run(self, run_id, *, status, report): ...
    async def save_artifact(self, org_id, run_id, name, data, content_type): ...
    async def set_steel_session_id(self, run_id, steel_session_id):
        self.steel_calls.append((run_id, steel_session_id))


def _fake_stream():
    async def _stream(agent, agent_input, thread_id):
        yield {"type": "message", "content": "ok"}
    return _stream


async def _collect(url, settings, spy_store, ctx_store, mock_session_cls):
    mp = pytest.MonkeyPatch()
    mp.setattr(runner, "stream_events", _fake_stream())
    mp.setattr(runner, "BrowserSession", mock_session_cls)
    mp.setattr(runner, "assert_public_url", lambda u: None)
    try:
        events = [e async for e in runner.run_qa(
            url, None, None, settings,
            agent_factory=lambda s, st: object(),
            run_store=spy_store,
            context_store=ctx_store,
            org_id=DEFAULT_ORG_ID,
        )]
    finally:
        mp.undo()
    return events


async def test_emits_live_view_for_steel_run(tmp_path):
    settings = Settings(artifacts_dir=tmp_path, headless=True)
    spy_store = _SpyRunStore()
    ctx_store = LocalContextStore(tmp_path / "ctx")

    class _SteelSession:
        def __init__(self, **k):
            self.page = type("P", (), {"url": "https://example.com/x"})()
            self.credentials = None
            self.email_account = None
            self.failed_requests = []
            self._steel = type("S", (), {"id": "steel-id-abc"})()
            self.steel_debug_url = "https://api.steel.dev/v1/sessions/s1/player"

        async def start(self): ...
        async def stop(self): ...

    events = await _collect(
        "https://example.com/x", settings, spy_store, ctx_store, _SteelSession
    )

    types = [e["type"] for e in events]
    assert "live_view" in types, f"no live_view in {types}"

    live_ev = next(e for e in events if e["type"] == "live_view")
    assert live_ev["url"] == "https://api.steel.dev/v1/sessions/s1/player?interactive=false"

    # run_started must precede live_view
    assert types.index("run_started") < types.index("live_view")

    # set_steel_session_id must have been called with the session id
    assert spy_store.steel_calls == [(events[0]["thread_id"], "steel-id-abc")]


async def test_local_run_emits_no_live_view(tmp_path):
    settings = Settings(artifacts_dir=tmp_path, headless=True)
    spy_store = _SpyRunStore()
    ctx_store = LocalContextStore(tmp_path / "ctx")

    class _LocalSession:
        def __init__(self, **k):
            self.page = type("P", (), {"url": "https://example.com/x"})()
            self.credentials = None
            self.email_account = None
            self.failed_requests = []
            self._steel = None
            self.steel_debug_url = None

        async def start(self): ...
        async def stop(self): ...

    events = await _collect(
        "https://example.com/x", settings, spy_store, ctx_store, _LocalSession
    )

    types = [e["type"] for e in events]
    assert "live_view" not in types
    assert spy_store.steel_calls == []
