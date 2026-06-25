import asyncio

import pytest
from fastapi.testclient import TestClient

import qa_agent.server.app as app_module
from qa_agent.server.app import app
from qa_agent.store.local import LocalContextStore, LocalRunStore
from qa_agent.store.types import RunRecord
from qa_agent.auth import current_org, require_user, DEMO_ORG_ID
from qa_agent.ratelimit import RateLimiter

_UID = "11111111-1111-1111-1111-111111111111"


@pytest.fixture
def stores(tmp_path):
    """Local stores rooted under the test's tmp dir for full isolation."""
    run_store = LocalRunStore(tmp_path / "runs")
    ctx_store = LocalContextStore(tmp_path / "ctx")
    return run_store, ctx_store


@pytest.fixture
def client(tmp_path, monkeypatch, stores):
    # Pin the lifespan-built stores to tmp-rooted local stores so tests never touch real .runs.
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setattr(app_module, "build_stores", lambda settings: stores)
    with TestClient(app) as c:   # triggers lifespan startup
        yield c


def test_health_reports_store_backend(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok" and body["store"] in ("local", "supabase")


def test_hsts_header_present(client):
    headers = {k.lower() for k in client.get("/health").headers}
    assert "strict-transport-security" in headers


def test_context_round_trip(client):
    assert client.get("/context").json() == {"context": ""}
    assert client.put("/context", json={"context": "facts"}).json() == {"ok": True}
    assert client.get("/context").json() == {"context": "facts"}


def test_list_runs_requires_login(client):
    # Anonymous (demo) caller must be rejected from history.
    r = client.get("/runs")
    assert r.status_code == 401


def test_list_runs_empty_ok_when_authed(client):
    app.dependency_overrides[current_org] = lambda: _UID
    try:
        r = client.get("/runs")
        assert r.status_code == 200
        assert r.json() == {"runs": []}
    finally:
        app.dependency_overrides.pop(current_org, None)


def test_list_runs_returns_seeded_run_when_authed(client, stores):
    run_store, _ = stores
    rec = RunRecord(
        id="abc123", org_id=_UID, url="https://example.com/x",
        brief=None, status="finished", summary="all good",
        passed=2, total=3, defect_count=1,
    )
    asyncio.run(run_store.create_run(rec))

    app.dependency_overrides[current_org] = lambda: _UID
    try:
        r = client.get("/runs")
        assert r.status_code == 200
        runs = r.json()["runs"]
        assert len(runs) == 1 and runs[0]["id"] == "abc123"
        assert runs[0]["summary"] == "all good"
    finally:
        app.dependency_overrides.pop(current_org, None)


def test_run_returns_id_and_events_stream(client, monkeypatch):
    captured = {}

    async def _fake_run_qa(url, brief, creds, settings, *, run_store, context_store,
                           org_id, run_id, agent_factory=None, email_account=None):
        captured["run_id"] = run_id
        yield {"type": "run_started", "thread_id": run_id, "url": url}
        yield {"type": "message", "content": "hi"}

    monkeypatch.setattr(app_module, "run_qa", _fake_run_qa)

    r = client.post("/run", json={"url": "https://example.com/x"})
    assert r.status_code == 200
    run_id = r.json()["run_id"]

    with client.stream("GET", f"/events/{run_id}") as s:
        body = "".join(chunk for chunk in s.iter_text())
    assert "run_started" in body
    assert run_id in body          # thread_id echoed the unified run_id
    assert "hi" in body
    assert captured["run_id"] == run_id   # /run passed the same id into run_qa


def test_events_unknown_run_is_error(client):
    r = client.get("/events/deadbeefdeadbeef")
    assert r.status_code == 200          # SSE response, error in the body
    assert "unknown run" in r.text


def test_events_replays_finished_run(client, stores):
    run_store, _ = stores
    from qa_agent.auth import DEFAULT_ORG_ID

    rec = RunRecord(id="finished1", org_id=DEFAULT_ORG_ID, url="https://example.com/x",
                    status="finished")
    asyncio.run(run_store.create_run(rec))
    asyncio.run(run_store.append_event("finished1", {"type": "run_started", "thread_id": "finished1"}))
    asyncio.run(run_store.append_event("finished1", {"type": "message", "content": "replayed"}))

    # No live queue for this run -> must replay persisted events from the store.
    assert "finished1" not in app_module._QUEUES
    r = client.get("/events/finished1")
    assert r.status_code == 200
    assert "run_started" in r.text
    assert "replayed" in r.text


def test_put_context_rejects_oversized_body(client):
    from qa_agent.server.app import MAX_CONTEXT_BYTES
    big = "x" * (MAX_CONTEXT_BYTES + 1)
    r = client.put("/context", json={"context": big})
    assert r.status_code == 413


def test_unknown_report_is_404_not_500(client):
    """A run that doesn't exist should return 404 with no internal detail leaking."""
    r = client.get("/report/deadbeef")
    assert r.status_code == 404
    # No exception text should leak into the response body
    body = r.text
    assert "exc" not in body.lower() and "traceback" not in body.lower()


def test_report_serves_stored_html(client, stores):
    """Seeding a report.html artifact makes GET /report/{id} serve it back."""
    run_store, _ = stores
    from qa_agent.auth import DEFAULT_ORG_ID

    rec = RunRecord(id="rpt001", org_id=DEFAULT_ORG_ID, url="https://example.com/x", status="finished")
    asyncio.run(run_store.create_run(rec))
    asyncio.run(run_store.save_artifact(DEFAULT_ORG_ID, "rpt001", "report.html",
                                         b"<html>hi</html>", "text/html"))

    r = client.get("/report/rpt001")
    assert r.status_code == 200
    assert "hi" in r.text


def test_report_foreign_org_is_404(client, stores):
    """A run owned by the default org must return 404 to a foreign org."""
    run_store, _ = stores
    from qa_agent.auth import DEFAULT_ORG_ID, current_org

    rec = RunRecord(id="rpt002", org_id=DEFAULT_ORG_ID, url="https://example.com/x", status="finished")
    asyncio.run(run_store.create_run(rec))
    asyncio.run(run_store.save_artifact(DEFAULT_ORG_ID, "rpt002", "report.html",
                                         b"<html>secret</html>", "text/html"))

    app.dependency_overrides[current_org] = lambda: "99999999-9999-9999-9999-999999999999"
    try:
        r = client.get("/report/rpt002")
        assert r.status_code == 404
    finally:
        app.dependency_overrides.pop(current_org, None)


def test_artifact_returns_bytes_org_scoped(client, stores):
    """Artifact endpoint: returns bytes for the right org; 404 for foreign org; 404 for traversal."""
    run_store, _ = stores
    from qa_agent.auth import DEFAULT_ORG_ID, current_org

    rec = RunRecord(id="art001", org_id=DEFAULT_ORG_ID, url="https://example.com/x", status="finished")
    asyncio.run(run_store.create_run(rec))
    asyncio.run(run_store.save_artifact(DEFAULT_ORG_ID, "art001", "step-001.png",
                                         b"\x89PNG...", "image/png"))

    # Correct org: should return the bytes
    r = client.get("/artifact?run_id=art001&name=step-001.png")
    assert r.status_code == 200
    assert r.content == b"\x89PNG..."

    # Foreign org: should return 404
    app.dependency_overrides[current_org] = lambda: "99999999-9999-9999-9999-999999999999"
    try:
        r = client.get("/artifact?run_id=art001&name=step-001.png")
        assert r.status_code == 404
    finally:
        app.dependency_overrides.pop(current_org, None)

    # Path traversal: ValueError from store must surface as 404, not 500
    r = client.get("/artifact?run_id=art001&name=../../etc/passwd")
    assert r.status_code == 404


def test_events_active_run_foreign_org_is_unknown(client, monkeypatch):
    """IDOR guard: a foreign org must not receive the live event stream of another org's run."""
    from qa_agent.server.app import app
    from qa_agent.auth import current_org

    captured = {}

    async def _fake_run_qa(url, brief, creds, settings, *, run_store, context_store,
                           org_id, run_id, agent_factory=None, email_account=None):
        captured["run_id"] = run_id
        yield {"type": "run_started", "thread_id": run_id, "url": url}
        # Keep the run "active" long enough for the foreign-org request to hit the live queue.
        await asyncio.sleep(0.3)
        yield {"type": "run_finished", "thread_id": run_id}

    monkeypatch.setattr(app_module, "run_qa", _fake_run_qa)

    r = client.post("/run", json={"url": "https://example.com"})
    assert r.status_code == 200
    rid = r.json()["run_id"]

    # A DIFFERENT org now asks for the live stream.
    app.dependency_overrides[current_org] = lambda: "99999999-9999-9999-9999-999999999999"
    try:
        with client.stream("GET", f"/events/{rid}") as resp:
            body = "".join(chunk for chunk in resp.iter_text())
        assert "unknown run" in body, f"Expected 'unknown run' in body but got: {body!r}"
        assert "run_started" not in body, "Foreign org must NOT receive owner's live events"
    finally:
        app.dependency_overrides.pop(current_org, None)


def test_demo_run_rate_limited(client, monkeypatch):
    async def _fake_run_qa(url, brief, creds, settings, *, run_store, context_store,
                           org_id, run_id, agent_factory=None, email_account=None):
        yield {"type": "run_started", "thread_id": run_id, "url": url}

    monkeypatch.setattr(app_module, "run_qa", _fake_run_qa)
    prev = app.state.demo_limiter
    app.state.demo_limiter = RateLimiter(limit=1, window_s=1000)
    try:
        r1 = client.post("/run", json={"url": "https://example.com/x"})
        assert r1.status_code == 200
        r2 = client.post("/run", json={"url": "https://example.com/x"})
        assert r2.status_code == 429
        assert "sign up" in r2.json()["detail"]
    finally:
        app.state.demo_limiter = prev


def test_config_exposes_only_public_keys(client):
    body = client.get("/config").json()
    # Exactly the two public values — never the service-role key or JWT secret.
    assert set(body) == {"supabase_url", "supabase_anon_key"}


def test_demo_rate_limit_ignores_spoofed_leftmost_xff(client, monkeypatch):
    async def _fake_run_qa(url, brief, creds, settings, *, run_store, context_store,
                           org_id, run_id, agent_factory=None, email_account=None):
        yield {"type": "run_started", "thread_id": run_id, "url": url}

    monkeypatch.setattr(app_module, "run_qa", _fake_run_qa)
    prev = app.state.demo_limiter
    app.state.demo_limiter = RateLimiter(limit=1, window_s=1000)
    try:
        # Same trusted (rightmost) hop 9.9.9.9; attacker rotates the leftmost value.
        r1 = client.post("/run", json={"url": "https://example.com/x"},
                         headers={"X-Forwarded-For": "1.1.1.1, 9.9.9.9"})
        r2 = client.post("/run", json={"url": "https://example.com/x"},
                         headers={"X-Forwarded-For": "2.2.2.2, 9.9.9.9"})
        assert r1.status_code == 200
        assert r2.status_code == 429   # spoofing the leftmost did NOT create a new bucket
    finally:
        app.state.demo_limiter = prev
