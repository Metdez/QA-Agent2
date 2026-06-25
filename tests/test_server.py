import asyncio
import json

import pytest
import qa_agent.server.app as app_module
from fastapi.testclient import TestClient
from qa_agent.store.local import LocalContextStore, LocalRunStore
from qa_agent.store.types import RunRecord

# NOTE: /run + read-through /events and the store-backed /context round-trip now require the
# app lifespan (app.state.dispatcher / run_store / context_store) and run_qa's new
# store/org/run_id kwargs. Those behaviors are covered by tests/test_server_runs.py, which uses
# the lifespan-driven `client` fixture with tmp-rooted stores. The former lifespan-free
# variants here were superseded and removed.


@pytest.fixture
def stores(tmp_path):
    """Local stores rooted under the test's tmp dir for full isolation."""
    run_store = LocalRunStore(tmp_path / "runs")
    ctx_store = LocalContextStore(tmp_path / "ctx")
    return run_store, ctx_store


@pytest.fixture
def client(tmp_path, monkeypatch, stores):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setattr(app_module, "build_stores", lambda settings: stores)
    with TestClient(app_module.app) as c:
        yield c


def test_index_served(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    client = TestClient(app_module.app)
    assert client.get("/").status_code == 200


def test_report_route_renders_html(client, stores):
    """Store-backed /report/{id}: seeded report.html artifact is served back as HTML."""
    run_store, _ = stores
    from qa_agent.auth import DEFAULT_ORG_ID

    rec = RunRecord(id="run123", org_id=DEFAULT_ORG_ID, url="https://example.com/x", status="finished")
    asyncio.run(run_store.create_run(rec))
    asyncio.run(run_store.save_artifact(DEFAULT_ORG_ID, "run123", "report.html",
                                         b"<html><body>example.com/x</body></html>", "text/html"))

    r = client.get("/report/run123")
    assert r.status_code == 200
    assert "text/html" in r.headers["content-type"]
    assert "example.com/x" in r.text


def test_report_route_404_for_unknown_run(client):
    """Unknown run_id must return 404."""
    assert client.get("/report/nope").status_code == 404


def test_report_download_serves_standalone_file(client, stores):
    """Store-backed /report/{id}/download returns report.html as attachment."""
    run_store, _ = stores
    from qa_agent.auth import DEFAULT_ORG_ID

    rec = RunRecord(id="run123", org_id=DEFAULT_ORG_ID, url="https://example.com/x", status="finished")
    asyncio.run(run_store.create_run(rec))
    asyncio.run(run_store.save_artifact(DEFAULT_ORG_ID, "run123", "report.html",
                                         b"<html><body>standalone</body></html>", "text/html"))

    r = client.get("/report/run123/download")
    assert r.status_code == 200
    assert "standalone" in r.text
    assert "attachment" in r.headers.get("content-disposition", "")


# /context GET/PUT are now store-backed and org-scoped; covered under the lifespan-driven
# fixture in tests/test_server_runs.py:
#   - test_context_round_trip  — empty state, GET/PUT happy path
#   - test_put_context_rejects_oversized_body  — 413 guard
# The former file-backed variants were superseded and removed.


def test_index_contains_master_context_section(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    client = TestClient(app_module.app)
    html = client.get("/").text
    assert 'id="master_context"' in html
    assert 'id="save-context"' in html
    assert "Master context" in html


def test_steer_404_for_unknown_run(client):
    r = client.post("/steer/nope", json={"decision": "approve"})
    assert r.status_code == 404


def test_steer_409_when_not_awaiting(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    STEER_CHANNELS["r-wait"] = SteerChannel(DEFAULT_ORG_ID)  # awaiting defaults False
    try:
        r = client.post("/steer/r-wait", json={"decision": "approve"})
        assert r.status_code == 409
    finally:
        STEER_CHANNELS.pop("r-wait", None)


def test_steer_delivers_decision_when_awaiting(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    ch = SteerChannel(DEFAULT_ORG_ID)
    ch.awaiting = True
    STEER_CHANNELS["r-go"] = ch
    try:
        r = client.post("/steer/r-go", json={"decision": "respond", "message": "go to checkout"})
        assert r.status_code == 200
        assert ch.queue.get_nowait() == {"type": "respond", "message": "go to checkout"}
        assert ch.awaiting is False  # slot consumed -> a second concurrent POST would 409
    finally:
        STEER_CHANNELS.pop("r-go", None)


def test_steer_400_on_unknown_decision(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    ch = SteerChannel(DEFAULT_ORG_ID)
    ch.awaiting = True
    STEER_CHANNELS["r-bad"] = ch
    try:
        r = client.post("/steer/r-bad", json={"decision": "nuke"})
        assert r.status_code == 400
        assert ch.awaiting is True  # restored on bad input -> run stays paused for a retry
    finally:
        STEER_CHANNELS.pop("r-bad", None)


def test_steer_message_404_for_unknown_run(client):
    r = client.post("/steer/nope/message", json={"text": "hi"})
    assert r.status_code == 404


def test_steer_message_appends_and_echoes(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    import qa_agent.server.app as app_module
    import asyncio as _asyncio
    ch = SteerChannel(DEFAULT_ORG_ID)
    STEER_CHANNELS["r-msg"] = ch
    q = _asyncio.Queue()
    app_module._QUEUES["r-msg"] = (DEFAULT_ORG_ID, q)
    try:
        r = client.post("/steer/r-msg/message", json={"text": "go to checkout"})
        assert r.status_code == 200
        assert ch.messages == ["go to checkout"]          # queued for injection
        echoed = q.get_nowait()
        assert echoed == {"type": "steer_message", "text": "go to checkout"}
    finally:
        STEER_CHANNELS.pop("r-msg", None)
        app_module._QUEUES.pop("r-msg", None)


def test_steer_message_rejects_empty(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    ch = SteerChannel(DEFAULT_ORG_ID)
    STEER_CHANNELS["r-empty"] = ch
    try:
        r = client.post("/steer/r-empty/message", json={"text": "   "})
        assert r.status_code == 400
        assert ch.messages == []
    finally:
        STEER_CHANNELS.pop("r-empty", None)
