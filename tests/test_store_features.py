import asyncio
from qa_agent.store.local import LocalRunStore
from qa_agent.store.types import RunRecord

_ORG = "11111111-1111-1111-1111-111111111111"

def _store(tmp_path): return LocalRunStore(tmp_path / "runs")

def test_upsert_inserts_then_updates(tmp_path):
    s = _store(tmp_path)
    tcs = [{"flow": "Login flow", "status": "Pass"}, {"flow": "Signup", "status": "Fail"}]
    asyncio.run(s.upsert_features(_ORG, "app.x.com", "run1", tcs))
    feats = asyncio.run(s.list_features(_ORG, "app.x.com"))
    assert {f.name: f.status for f in feats} == {"Login flow": "passing", "Signup": "failing"}
    assert all(f.run_count == 1 for f in feats)
    asyncio.run(s.upsert_features(_ORG, "app.x.com", "run2", [{"flow": "Login flow", "status": "Fail"}]))
    feats = {f.name: f for f in asyncio.run(s.list_features(_ORG, "app.x.com"))}
    assert feats["Login flow"].status == "failing"
    assert feats["Login flow"].run_count == 2
    assert feats["Login flow"].last_run_id == "run2"
    assert len(feats) == 2

def test_skipped_status_not_logged(tmp_path):
    s = _store(tmp_path)
    asyncio.run(s.upsert_features(_ORG, "app.x.com", "r", [{"flow": "X", "status": "Skipped"}]))
    assert asyncio.run(s.list_features(_ORG, "app.x.com")) == []

def test_empty_host_is_noop(tmp_path):
    s = _store(tmp_path)
    asyncio.run(s.upsert_features(_ORG, "", "r", [{"flow": "X", "status": "Pass"}]))
    assert asyncio.run(s.list_features(_ORG, "")) == []

def test_features_scoped_by_org_and_host(tmp_path):
    s = _store(tmp_path)
    asyncio.run(s.upsert_features(_ORG, "a.com", "r", [{"flow": "F", "status": "Pass"}]))
    assert asyncio.run(s.list_features("other-org", "a.com")) == []
    assert asyncio.run(s.list_features(_ORG, "b.com")) == []

def test_list_domains_aggregates_runs_and_features(tmp_path):
    s = _store(tmp_path)
    asyncio.run(s.create_run(RunRecord(id="aaa", org_id=_ORG, url="https://app.x.com/1", status="finished")))
    asyncio.run(s.create_run(RunRecord(id="bbb", org_id=_ORG, url="https://app.x.com/2", status="finished")))
    asyncio.run(s.upsert_features(_ORG, "app.x.com", "aaa", [{"flow": "F", "status": "Pass"}]))
    doms = asyncio.run(s.list_domains(_ORG))
    assert len(doms) == 1
    d = doms[0]
    assert d.host == "app.x.com" and d.run_count == 2 and d.feature_count == 1
