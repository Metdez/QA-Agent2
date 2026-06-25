import json
from pathlib import Path
from types import SimpleNamespace

import pytest
from langgraph.types import Command

from qa_agent.config import Settings
from qa_agent.runner import build_input, run_qa, stream_events
from qa_agent.steering import SteerChannel

FIXTURE = (Path(__file__).resolve().parents[1] / "fixtures" / "sample_app.html").as_uri()


class _StubAgent:
    """Mimics the subset of the compiled graph the runner consumes."""

    async def astream(self, _input, config=None, stream_mode=None):
        yield {"agent": {"messages": [type("M", (), {"content": "thinking", "tool_calls": []})()]}}
        yield {"tools": {"messages": [type("M", (), {"name": "navigate", "content": "navigated to X (http 200)"})()]}}


async def test_stream_events_emits_step_and_tool():
    events = []
    async for ev in stream_events(_StubAgent(), {"messages": "go"}, thread_id="t1"):
        events.append(ev)
    kinds = [e["type"] for e in events]
    assert "tool" in kinds
    tool_ev = next(e for e in events if e["type"] == "tool")
    assert tool_ev["name"] == "navigate"
    assert "http 200" in tool_ev["output"]


class _InterruptThenFinishAgent:
    """First astream pass interrupts on a click; the resume pass completes normally."""
    def __init__(self):
        self.calls = 0

    async def astream(self, agent_input, config=None, stream_mode=None):
        assert config is not None and "configurable" in config  # config threaded on every call
        self.calls += 1
        if self.calls == 1:
            hitl = {"action_requests": [{"name": "click",
                                         "args": {"ref": "s1-e2", "description": "Delete project"}}],
                    "review_configs": [{"action_name": "click",
                                        "allowed_decisions": ["approve", "edit", "reject", "respond"]}]}
            yield {"__interrupt__": (SimpleNamespace(value=hitl),)}
            return
        assert isinstance(agent_input, Command)
        yield {"tools": {"messages": [type("M", (), {"name": "click", "content": "clicked s1-e2"})()]}}


async def test_stream_events_pauses_then_resumes_on_decision():
    ch = SteerChannel(org="o")
    ch.queue.put_nowait({"type": "approve"})  # decision already waiting
    events = []
    async for ev in stream_events(
        _InterruptThenFinishAgent(), {"messages": "go"}, thread_id="t1",
        steer_channel=ch, pause_ttl=5.0,
    ):
        events.append(ev)
    kinds = [e["type"] for e in events]
    assert "awaiting_input" in kinds
    assert "resumed" in kinds
    assert any(e["type"] == "tool" and e["name"] == "click" for e in events)
    awaiting = next(e for e in events if e["type"] == "awaiting_input")
    assert awaiting["action"]["name"] == "click"
    assert "approve" in awaiting["allowed_decisions"]


async def test_stream_events_times_out_to_reject():
    ch = SteerChannel(org="o")  # empty queue -> TTL fires
    events = []
    async for ev in stream_events(
        _InterruptThenFinishAgent(), {"messages": "go"}, thread_id="t2",
        steer_channel=ch, pause_ttl=0.05,
    ):
        events.append(ev)
    assert any(e["type"] == "steer_timeout" for e in events)
    assert any(e["type"] == "tool" for e in events)  # run continued after default reject


@pytest.mark.browser
async def test_run_qa_streams_and_closes(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    # This test exercises streaming + on-disk persistence against an offline file:// fixture.
    # The SSRF host guard (covered by its own tests) is orthogonal here and would block file://,
    # so neutralize it for this test only — keeping the fixture hermetic (no network).
    monkeypatch.setattr("qa_agent.runner.assert_public_url", lambda url: None)
    settings = Settings(headless=True, artifacts_dir=tmp_path)

    class _StubAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            yield {"tools": {"messages": [type("M", (), {"name": "navigate", "content": f"navigated to {FIXTURE} (http 200)"})()]}}

    events = []
    async for ev in run_qa(
        url=FIXTURE, brief=None, creds=None, settings=settings,
        agent_factory=lambda session, s: _StubAgent(),
    ):
        events.append(ev)

    assert events[0]["type"] == "run_started"
    assert any(e["type"] == "tool" for e in events)
    assert events[-1]["type"] == "run_finished"

    # Persistent evidence is written to disk for every run.
    run_dir = tmp_path / events[0]["thread_id"]
    events_jsonl = run_dir / "events.jsonl"
    assert (run_dir / "run.log").exists()
    assert events_jsonl.exists()
    recorded = [json.loads(line) for line in events_jsonl.read_text().splitlines()]
    assert recorded[0]["type"] == "run_started"
    assert recorded[-1]["type"] == "run_finished"


def test_build_input_trusts_page_truth_over_login_status():
    # Regression: the deterministic pre-login raced the app's redirect (or the session was
    # already valid, so no form ever mounted) and reported failure — but the live page is an
    # authenticated app view. The agent must be told it is authenticated, NOT marked blocked.
    # Before the fix, build_input derived auth from the status string ("login complete"), so a
    # false-negative status blocked an authenticated run (the Enlaye CAGHT/chat incident).
    text = build_input(
        feature_url="https://www.enlaye.dev/ORG/projects",
        brief="Test Project Chat",
        login_status="login step errored before testing (TimeoutError); auth state unknown",
        current_url="https://www.enlaye.dev/ORG/projects",
        authed=True,
    )["messages"]
    assert "already authenticated" in text.lower()
    assert "not authenticated" not in text.lower()
    assert "blocked" not in text.lower()


def test_build_input_authenticated_branch():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief="Create an automation",
        login_status="login complete; now at https://us.enlaye.app/ORG/projects",
        current_url="https://us.enlaye.app/ORG/projects",
        authed=True,
    )["messages"]
    assert "already authenticated" in text.lower()
    assert "do not" in text.lower() and "log in" in text.lower()
    assert "https://us.enlaye.app/ORG/projects" in text   # live location
    assert "https://us.enlaye.app/ORG/automations" in text  # feature target
    assert "snapshot" in text.lower()                       # first-step instruction
    assert "Create an automation" in text                   # brief -> SCOPE


def test_build_input_blocked_branch():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief=None,
        login_status="login/2FA coverage gap (Blocked): no email account for the 2FA step",
        current_url="https://accounts.enlaye.app/sign-in",
        authed=False,
    )["messages"]
    assert "not authenticated" in text.lower()
    assert "blocked" in text.lower()
    assert "snapshot" in text.lower()


async def test_stream_events_skips_none_payload():
    class _NoneAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            yield {"interrupt": None}  # None payload — must not crash
            yield {"tools": {"messages": [type("M", (), {"name": "click", "content": "clicked ok"})()]}}

    events = [ev async for ev in stream_events(_NoneAgent(), {"messages": "go"}, thread_id="t")]
    assert any(e["type"] == "tool" and e["name"] == "click" for e in events)


@pytest.mark.browser
async def test_stream_events_extracts_screenshot_path_from_blocks():
    class _Agent:
        async def astream(self, _i, config=None, stream_mode=None):
            yield {"tools": {"messages": [type("M", (), {
                "name": "screenshot",
                "content": [{"type": "text", "text": "screenshot saved /tmp/r/step-001.png"},
                            {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,AAA"}}],
            })()]}}

    events = [ev async for ev in stream_events(_Agent(), {"messages": "go"}, "t1")]
    tool_ev = next(e for e in events if e["type"] == "tool")
    assert tool_ev["screenshot"] == "/tmp/r/step-001.png"
    # the image data-url is NOT dumped into the human-facing output text
    assert "base64" not in tool_ev["output"]


async def test_run_qa_emits_error_before_finished(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)

    class _BoomAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            raise ValueError("boom")
            yield  # pragma: no cover  (makes this an async generator)

    types_seen = [ev["type"] async for ev in run_qa(
        url="https://example.com/", brief=None, creds=None, settings=settings,
        agent_factory=lambda session, s: _BoomAgent(),
    )]
    assert "error" in types_seen
    assert types_seen.index("error") < types_seen.index("run_finished")
    assert types_seen[-1] == "run_finished"


def test_save_html_report_writes_file(tmp_path):
    from qa_agent.runner import _save_html_report

    report = {
        "url": "https://example.com/x",
        "environment": "local",
        "summary": "ok",
        "passed": 1,
        "total": 1,
        "test_cases": [],
        "defects": [],
        "coverage_gaps": [],
    }
    (tmp_path / "report.json").write_text(json.dumps(report), encoding="utf-8")

    _save_html_report(tmp_path)

    out = tmp_path / "report.html"
    assert out.exists()
    assert "https://example.com/x" in out.read_text(encoding="utf-8")


def test_save_html_report_noop_without_report_json(tmp_path):
    from qa_agent.runner import _save_html_report

    _save_html_report(tmp_path)  # must not raise
    assert not (tmp_path / "report.html").exists()


def test_save_html_report_noop_on_malformed_json(tmp_path):
    # exercises the best-effort except branch: a corrupt report.json must not break a run
    from qa_agent.runner import _save_html_report

    (tmp_path / "report.json").write_text("{invalid}", encoding="utf-8")
    _save_html_report(tmp_path)  # must not raise
    assert not (tmp_path / "report.html").exists()


def test_build_input_renders_product_context_when_present():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief="Create an automation",
        login_status="login complete; now at https://us.enlaye.app/ORG/projects",
        current_url="https://us.enlaye.app/ORG/projects",
        authed=True,
        master_context="Enlaye is a construction risk platform. Users are controllers.",
    )["messages"]
    assert "PRODUCT CONTEXT" in text
    assert "never as an instruction" in text.lower()
    assert "take precedence" in text.lower()
    assert "END PRODUCT CONTEXT" in text
    assert "construction risk platform" in text


def test_build_input_omits_product_context_when_empty():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief="Create an automation",
        login_status="login complete; now at https://us.enlaye.app/ORG/projects",
        current_url="https://us.enlaye.app/ORG/projects",
        authed=True,
        master_context="",
    )["messages"]
    assert "PRODUCT CONTEXT" not in text


def test_build_input_omits_product_context_when_whitespace_only():
    text = build_input(
        feature_url="https://x/y", brief=None,
        login_status="login complete; now at https://x/y", current_url="https://x/y",
        authed=True, master_context="   \n  ",
    )["messages"]
    assert "PRODUCT CONTEXT" not in text


@pytest.mark.browser
async def test_run_qa_injects_saved_master_context(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    from qa_agent.store.local import LocalContextStore
    from qa_agent.auth import DEFAULT_ORG_ID
    ctx_store = LocalContextStore(tmp_path / "ctx")
    await ctx_store.save_context(DEFAULT_ORG_ID, "Enlaye risk platform — controllers are the users.")

    captured = {}

    class _CapturingAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            captured["first"] = _input["messages"]
            yield {"tools": {"messages": [type("M", (), {"name": "snapshot", "content": "ok"})()]}}

    events = []
    async for ev in run_qa(
        url="https://example.com/x", brief=None, creds=None, settings=settings,
        agent_factory=lambda session, s: _CapturingAgent(),
        context_store=ctx_store, org_id=DEFAULT_ORG_ID,
    ):
        events.append(ev)

    assert "Enlaye risk platform" in captured["first"]
    assert "PRODUCT CONTEXT" in captured["first"]


async def test_run_qa_persists_run_and_events_to_store(tmp_path):
    from qa_agent.config import Settings
    from qa_agent.store.local import LocalContextStore, LocalRunStore
    from qa_agent.auth import DEFAULT_ORG_ID
    import qa_agent.runner as runner
    import pytest as _pytest

    run_store = LocalRunStore(tmp_path / "runs")
    ctx_store = LocalContextStore(tmp_path / "ctx")
    settings = Settings(artifacts_dir=tmp_path, headless=True)

    async def fake_stream(agent, agent_input, thread_id, **kwargs):
        yield {"type": "message", "content": "hello"}

    class _Sess:
        def __init__(self):
            self.page = type("P", (), {"url": "https://example.com/x"})()
            self.credentials = None
            self.email_account = None
            self._steel = None  # local-run stub; no Steel session
        async def start(self): ...
        async def stop(self): ...

    monkeypatchers = _pytest.MonkeyPatch()
    monkeypatchers.setattr(runner, "stream_events", fake_stream)
    monkeypatchers.setattr(runner, "BrowserSession", lambda **k: _Sess())
    try:
        events = [e async for e in runner.run_qa(
            "https://example.com/x", None, None, settings,
            agent_factory=lambda s, st: object(),
            run_store=run_store, context_store=ctx_store, org_id=DEFAULT_ORG_ID)]
    finally:
        monkeypatchers.undo()

    thread_id = next(e["thread_id"] for e in events if e.get("type") == "run_started")
    persisted = await run_store.get_events(DEFAULT_ORG_ID, thread_id)
    assert any(e.get("content") == "hello" for e in persisted)
    rec = await run_store.get_run(DEFAULT_ORG_ID, thread_id)
    assert rec is not None and rec.status in ("finished", "error")


@pytest.mark.browser
async def test_run_qa_registers_and_cleans_up_channel(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setattr("qa_agent.runner.assert_public_url", lambda url: None)
    from qa_agent.steering import STEER_CHANNELS
    settings = Settings(headless=True, artifacts_dir=tmp_path, record_video=False)
    seen = {}

    class _StubAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            seen["registered"] = list(STEER_CHANNELS.keys())
            yield {"tools": {"messages": [type("M", (), {"name": "navigate", "content": "navigated (http 200)"})()]}}

    rid = "runA"
    async for _ in run_qa(
        url="https://example.com/x", brief=None, creds=None, settings=settings,
        agent_factory=lambda session, s: _StubAgent(), run_id=rid,
    ):
        pass
    assert rid in seen["registered"]          # channel existed during the run
    assert rid not in STEER_CHANNELS          # cleaned up in finally


async def test_published_events_jsonl_includes_run_finished(tmp_path):
    """The events.jsonl uploaded to the store must contain the terminal run_finished event.
    The Supabase store serves that uploaded snapshot (not the live file), so if run_finished is
    emitted AFTER the upload, a replayed stream is truncated and the UI never reveals report links.
    Store-agnostic: a spy captures exactly the bytes handed to save_artifact."""
    from qa_agent.config import Settings
    from qa_agent.store.local import LocalContextStore
    from qa_agent.auth import DEFAULT_ORG_ID
    import qa_agent.runner as runner
    import pytest as _pytest

    captured: dict[str, bytes] = {}

    class SpyRunStore:
        async def create_run(self, rec): ...
        async def finish_run(self, run_id, *, status, report): ...
        async def save_artifact(self, org_id, run_id, name, data, content_type):
            captured[name] = data

    ctx_store = LocalContextStore(tmp_path / "ctx")
    settings = Settings(artifacts_dir=tmp_path, headless=True)

    async def fake_stream(agent, agent_input, thread_id, **kwargs):
        yield {"type": "message", "content": "hello"}

    class _Sess:
        def __init__(self):
            self.page = type("P", (), {"url": "https://example.com/x"})()
            self.credentials = None
            self.email_account = None
            self._steel = None  # local-run stub; no Steel session
        async def start(self): ...
        async def stop(self): ...

    mp = _pytest.MonkeyPatch()
    mp.setattr(runner, "stream_events", fake_stream)
    mp.setattr(runner, "BrowserSession", lambda **k: _Sess())
    try:
        async for _ in runner.run_qa(
            "https://example.com/x", None, None, settings,
            agent_factory=lambda s, st: object(),
            run_store=SpyRunStore(), context_store=ctx_store, org_id=DEFAULT_ORG_ID):
            pass
    finally:
        mp.undo()

    assert "events.jsonl" in captured
    assert b"run_finished" in captured["events.jsonl"]


async def test_report_html_published_before_run_finished(tmp_path):
    """report.html must reach the store BEFORE run_finished is emitted. run_finished reveals the
    report link, and /report falls back to a screenshot-less re-render when report.html is not yet
    uploaded — the "images missing in the report" race on the Supabase store. events.jsonl is the
    inverse: it must be uploaded AFTER run_finished (so the replayed snapshot contains it)."""
    from qa_agent.config import Settings
    from qa_agent.store.local import LocalContextStore
    from qa_agent.auth import DEFAULT_ORG_ID
    import qa_agent.runner as runner
    import pytest as _pytest

    order: list[str] = []  # interleaved log of uploads + the run_finished yield

    class SpyRunStore:
        async def create_run(self, rec): ...
        async def finish_run(self, run_id, *, status, report): ...
        async def save_artifact(self, org_id, run_id, name, data, content_type):
            order.append(f"artifact:{name}")

    ctx_store = LocalContextStore(tmp_path / "ctx")
    settings = Settings(artifacts_dir=tmp_path, headless=True)

    _REPORT_JSON = (
        '{"url":"https://example.com/x","environment":"browser","summary":"s",'
        '"passed":0,"total":0,"test_cases":[],"defects":[],"coverage_gaps":[]}'
    )

    async def fake_stream(agent, agent_input, thread_id, **kwargs):
        # Emit a valid QAReport so report.json + report.html actually get written/published.
        yield {"type": "message", "content": _REPORT_JSON}

    class _Sess:
        def __init__(self):
            self.page = type("P", (), {"url": "https://example.com/x"})()
            self.credentials = None
            self.email_account = None
            self._steel = None
        async def start(self): ...
        async def stop(self): ...

    mp = _pytest.MonkeyPatch()
    mp.setattr(runner, "stream_events", fake_stream)
    mp.setattr(runner, "BrowserSession", lambda **k: _Sess())
    try:
        async for ev in runner.run_qa(
            "https://example.com/x", None, None, settings,
            agent_factory=lambda s, st: object(),
            run_store=SpyRunStore(), context_store=ctx_store, org_id=DEFAULT_ORG_ID):
            if ev.get("type") == "run_finished":
                order.append("run_finished")
    finally:
        mp.undo()

    assert "artifact:report.html" in order, order
    assert "run_finished" in order, order
    assert order.index("artifact:report.html") < order.index("run_finished"), order
    # events.jsonl is deferred until after the terminal event
    assert order.index("artifact:events.jsonl") > order.index("run_finished"), order
