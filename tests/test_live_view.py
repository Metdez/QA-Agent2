"""Live MJPEG view: the multipart frame format must be exact (a wrong CRLF and the <img> won't
render), and the session registry must be populated during a run and cleared after (a leak would
keep a dead page reachable from /live)."""

from pathlib import Path

import pytest

from qa_agent.live import LIVE_SESSIONS, mjpeg_chunk

FIXTURE = (Path(__file__).resolve().parents[1] / "fixtures" / "sample_app.html").as_uri()


def test_mjpeg_chunk_format():
    body = b"\xff\xd8\xff\xe0jpegbytes"
    chunk = mjpeg_chunk(body)
    assert chunk.startswith(b"--frame\r\n")
    assert b"Content-Type: image/jpeg\r\n" in chunk
    assert b"Content-Length: " + str(len(body)).encode() + b"\r\n\r\n" in chunk
    assert chunk.endswith(body + b"\r\n")


@pytest.mark.browser
async def test_run_registers_then_clears_live_session(tmp_path, monkeypatch):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.config import Settings
    from qa_agent.runner import run_qa

    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setattr("qa_agent.runner.assert_public_url", lambda url: None)
    settings = Settings(headless=True, artifacts_dir=tmp_path)

    seen_live = []

    class _StubAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            seen_live.append(list(LIVE_SESSIONS.values()))  # registered before the agent streams
            yield {"tools": {"messages": [type("M", (), {
                "name": "navigate", "content": f"navigated to {FIXTURE} (http 200)"})()]}}

    thread_id = None
    async for ev in run_qa(url=FIXTURE, brief=None, creds=None, settings=settings,
                           agent_factory=lambda session, s: _StubAgent()):
        if ev["type"] == "run_started":
            thread_id = ev["thread_id"]

    assert seen_live and seen_live[0]            # the session was live (reachable by /live) mid-run
    owner, _session = seen_live[0][0]            # registry value is (owning_org, session) — /live
    assert owner == DEFAULT_ORG_ID               # authorizes against this, so the org must be bound
    assert thread_id not in LIVE_SESSIONS        # ...and removed afterward — no leak
