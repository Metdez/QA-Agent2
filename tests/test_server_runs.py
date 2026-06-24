import pytest
from fastapi.testclient import TestClient
from qa_agent.server.app import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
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
