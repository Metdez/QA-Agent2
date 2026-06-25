import asyncio

import pytest
from fastapi.testclient import TestClient

import qa_agent.server.app as app_module
from qa_agent.server.app import app
from qa_agent.store.local import LocalContextStore, LocalRunStore
from qa_agent.store.types import RunRecord
from qa_agent.auth import current_org, require_user

_UID = "11111111-1111-1111-1111-111111111111"


@pytest.fixture
def stores(tmp_path):
    run_store = LocalRunStore(tmp_path / "runs")
    ctx_store = LocalContextStore(tmp_path / "ctx")
    return run_store, ctx_store


@pytest.fixture
def client(tmp_path, monkeypatch, stores):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setattr(app_module, "build_stores", lambda settings: stores)
    with TestClient(app) as c:
        yield c


def test_domains_requires_login(client):
    assert client.get("/domains").status_code == 401
    assert client.get("/domains/app.x.com/features").status_code == 401


def test_domains_and_features_when_authed(client, stores):
    run_store, _ = stores
    asyncio.run(run_store.create_run(RunRecord(id="aaa", org_id=_UID, url="https://app.x.com/1", status="finished")))
    asyncio.run(run_store.create_run(RunRecord(id="bbb", org_id=_UID, url="https://app.x.com/2", status="finished")))
    asyncio.run(run_store.upsert_features(_UID, "app.x.com", "aaa", [{"flow": "Login", "status": "Pass"}, {"flow": "Signup", "status": "Fail"}]))
    app.dependency_overrides[current_org] = lambda: _UID
    try:
        doms = client.get("/domains").json()["domains"]
        assert len(doms) == 1
        assert doms[0]["host"] == "app.x.com" and doms[0]["run_count"] == 2 and doms[0]["feature_count"] == 2
        feats = client.get("/domains/app.x.com/features").json()["features"]
        assert {f["name"]: f["status"] for f in feats} == {"Login": "passing", "Signup": "failing"}
    finally:
        app.dependency_overrides.pop(current_org, None)


def test_runs_host_filter(client, stores):
    run_store, _ = stores
    asyncio.run(run_store.create_run(RunRecord(id="aaa", org_id=_UID, url="https://app.x.com/1", status="finished")))
    asyncio.run(run_store.create_run(RunRecord(id="ccc", org_id=_UID, url="https://other.com/1", status="finished")))
    app.dependency_overrides[current_org] = lambda: _UID
    try:
        all_runs = client.get("/runs").json()["runs"]
        assert len(all_runs) == 2
        filtered = client.get("/runs?host=app.x.com").json()["runs"]
        assert len(filtered) == 1 and filtered[0]["id"] == "aaa"
    finally:
        app.dependency_overrides.pop(current_org, None)
