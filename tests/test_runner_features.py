import asyncio
from qa_agent.runner import _log_features
from qa_agent.store.local import LocalRunStore


def test_log_features_writes_registry(tmp_path):
    s = LocalRunStore(tmp_path)
    report = {"test_cases": [{"flow": "Login", "status": "Pass"}]}
    asyncio.run(_log_features(s, "org1", "https://app.x.com/y", "run1", report))
    feats = asyncio.run(s.list_features("org1", "app.x.com"))
    assert len(feats) == 1 and feats[0].name == "Login" and feats[0].status == "passing"


def test_log_features_noop_on_empty_host(tmp_path):
    s = LocalRunStore(tmp_path)
    asyncio.run(_log_features(s, "org1", "", "run1", {"test_cases": [{"flow": "X", "status": "Pass"}]}))
    assert asyncio.run(s.list_features("org1", "")) == []


def test_log_features_noop_on_none_report(tmp_path):
    s = LocalRunStore(tmp_path)
    asyncio.run(_log_features(s, "org1", "https://app.x.com", "run1", None))
    assert asyncio.run(s.list_features("org1", "app.x.com")) == []
