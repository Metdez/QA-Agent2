import json
from pathlib import Path

import pytest
import qa_agent.server.app as app_module
from fastapi import HTTPException
from fastapi.testclient import TestClient
from qa_agent.config import Settings


# NOTE: /run + read-through /events and the store-backed /context round-trip now require the
# app lifespan (app.state.dispatcher / run_store / context_store) and run_qa's new
# store/org/run_id kwargs. Those behaviors are covered by tests/test_server_runs.py, which uses
# the lifespan-driven `client` fixture with tmp-rooted stores. The former lifespan-free
# variants here were superseded and removed.


def test_index_served(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    client = TestClient(app_module.app)
    assert client.get("/").status_code == 200


def _seed_run(artifacts_dir: Path, run_id: str) -> None:
    run_dir = artifacts_dir / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    report = {
        "url": "https://example.com/x", "environment": "local", "summary": "ok",
        "passed": 1, "total": 1, "test_cases": [], "defects": [], "coverage_gaps": [],
    }
    (run_dir / "report.json").write_text(json.dumps(report), encoding="utf-8")
    (run_dir / "report.html").write_text("<html><body>standalone</body></html>", encoding="utf-8")


def _patch_artifacts(monkeypatch, tmp_path):
    # `artifacts_dir` has no env alias (config.py:41), so point the routes' Settings() at tmp_path.
    monkeypatch.setattr(app_module, "Settings", lambda: Settings(artifacts_dir=tmp_path))


def test_report_route_renders_html(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_artifacts(monkeypatch, tmp_path)
    _seed_run(tmp_path, "run123")
    client = TestClient(app_module.app)
    r = client.get("/report/run123")
    assert r.status_code == 200
    assert "text/html" in r.headers["content-type"]
    assert "example.com/x" in r.text


def test_report_route_404_for_unknown_run(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_artifacts(monkeypatch, tmp_path)
    client = TestClient(app_module.app)
    assert client.get("/report/nope").status_code == 404


def test_report_download_serves_standalone_file(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_artifacts(monkeypatch, tmp_path)
    _seed_run(tmp_path, "run123")
    client = TestClient(app_module.app)
    r = client.get("/report/run123/download")
    assert r.status_code == 200
    assert "standalone" in r.text


def test_report_route_500_on_malformed_report_json(tmp_path, monkeypatch):
    # A corrupt/pre-schema report.json must yield a clean error, not an unhandled 500 stack.
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_artifacts(monkeypatch, tmp_path)
    run_dir = tmp_path / "runX"
    run_dir.mkdir()
    (run_dir / "report.json").write_text("{not valid json", encoding="utf-8")
    client = TestClient(app_module.app, raise_server_exceptions=False)
    r = client.get("/report/runX")
    assert r.status_code == 500
    assert "could not be parsed" in r.text


def test_safe_run_dir_rejects_sibling_prefix_traversal(tmp_path, monkeypatch):
    # Regression: a plain str.startswith guard accepts '/x/runs-evil' when base is '/x/runs'.
    # is_relative_to must reject a run_id that escapes the artifacts dir to a sibling.
    base = tmp_path / "runs"
    base.mkdir()
    evil = tmp_path / "runs-evil" / "testrun"
    evil.mkdir(parents=True)
    monkeypatch.setattr(app_module, "Settings", lambda: Settings(artifacts_dir=base))

    with pytest.raises(HTTPException) as exc:
        app_module._safe_run_dir("../runs-evil/testrun")
    assert exc.value.status_code == 404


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
