import json
from pathlib import Path

import pytest

from qa_agent.config import Settings
from qa_agent.runner import build_input, run_qa, stream_events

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


@pytest.mark.browser
async def test_run_qa_streams_and_closes(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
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


def test_build_input_authenticated_branch():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief="Create an automation",
        login_status="login complete; now at https://us.enlaye.app/ORG/projects",
        current_url="https://us.enlaye.app/ORG/projects",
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
        master_context="",
    )["messages"]
    assert "PRODUCT CONTEXT" not in text


def test_build_input_omits_product_context_when_whitespace_only():
    text = build_input(
        feature_url="https://x/y", brief=None,
        login_status="login complete; now at https://x/y", current_url="https://x/y",
        master_context="   \n  ",
    )["messages"]
    assert "PRODUCT CONTEXT" not in text


@pytest.mark.browser
async def test_run_qa_injects_saved_master_context(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path, context_file=tmp_path / "ctx.md")
    from qa_agent.context_store import save_master_context
    save_master_context(settings, "Enlaye risk platform — controllers are the users.")

    captured = {}

    class _CapturingAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            captured["first"] = _input["messages"]
            yield {"tools": {"messages": [type("M", (), {"name": "snapshot", "content": "ok"})()]}}

    events = []
    async for ev in run_qa(
        url="https://example.com/x", brief=None, creds=None, settings=settings,
        agent_factory=lambda session, s: _CapturingAgent(),
    ):
        events.append(ev)

    assert "Enlaye risk platform" in captured["first"]
    assert "PRODUCT CONTEXT" in captured["first"]
