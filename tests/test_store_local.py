import pytest

from qa_agent.config import Settings
from qa_agent.store import RunRecord, RunStore
from qa_agent.store.factory import build_stores
from qa_agent.store.local import LocalContextStore, LocalRunStore

ORG = "00000000-0000-0000-0000-000000000001"


@pytest.fixture
def store(tmp_path):
    return LocalRunStore(tmp_path)


async def test_create_get_run_round_trips(store):
    assert isinstance(store, RunStore)
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test", status="running"))
    rec = await store.get_run(ORG, "abc")
    assert rec is not None and rec.url == "https://x.test" and rec.status == "running"
    assert rec.created_at is not None


async def test_get_run_wrong_org_returns_none(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    assert await store.get_run("other-org", "abc") is None


async def test_finish_run_sets_status_and_report(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    await store.finish_run("abc", status="finished",
                           report={"summary": "ok", "passed": 1, "total": 1, "defects": []})
    rec = await store.get_run(ORG, "abc")
    assert rec.status == "finished" and rec.summary == "ok"
    assert rec.passed == 1 and rec.total == 1 and rec.defect_count == 0
    assert rec.finished_at is not None


async def test_list_runs_newest_first(store):
    await store.create_run(RunRecord(id="a", org_id=ORG, url="https://1.test"))
    await store.create_run(RunRecord(id="b", org_id=ORG, url="https://2.test"))
    runs = await store.list_runs(ORG)
    assert [r.id for r in runs] == ["b", "a"]


async def test_append_and_get_events(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    await store.append_event("abc", {"type": "message", "content": "hi"})
    await store.append_event("abc", {"type": "tool", "name": "snapshot"})
    evs = await store.get_events(ORG, "abc")
    assert len(evs) == 2 and evs[0]["content"] == "hi"


async def test_save_and_read_artifact(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    await store.save_artifact(ORG, "abc", "step-001.png", b"\x89PNG", "image/png")
    assert await store.artifact_bytes(ORG, "abc", "step-001.png") == b"\x89PNG"


async def test_sweep_orphans_marks_running_as_error(store):
    await store.create_run(RunRecord(id="a", org_id=ORG, url="https://1.test", status="running"))
    await store.create_run(RunRecord(id="b", org_id=ORG, url="https://2.test", status="finished"))
    n = await store.sweep_orphans()
    assert n == 1
    assert (await store.get_run(ORG, "a")).status == "error"


async def test_context_store_round_trips(tmp_path):
    cs = LocalContextStore(tmp_path / "ctx")
    assert await cs.load_context(ORG) == ""          # empty default, never errors
    await cs.save_context(ORG, "Product facts here")
    assert await cs.load_context(ORG) == "Product facts here"


async def test_context_store_isolated_per_org(tmp_path):
    cs = LocalContextStore(tmp_path / "ctx")
    await cs.save_context(ORG, "org-one")
    assert await cs.load_context("other") == ""


def test_factory_uses_local_when_no_supabase(tmp_path):
    settings = Settings(artifacts_dir=tmp_path, supabase_url="")
    run_store, ctx_store = build_stores(settings)
    assert isinstance(run_store, LocalRunStore)
    assert isinstance(ctx_store, LocalContextStore)


# --- Fix 1: Path traversal security tests (TDD — written before the guard) ---

async def test_save_artifact_rejects_traversal_name(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    with pytest.raises(ValueError):
        await store.save_artifact(ORG, "abc", "../escape.txt", b"x", "text/plain")


async def test_artifact_bytes_rejects_traversal_name(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    with pytest.raises(ValueError):
        await store.artifact_bytes(ORG, "abc", "../../etc/passwd")


async def test_rejects_traversal_run_id(store):
    with pytest.raises(ValueError):
        await store.append_event("../evil", {"type": "x"})


# --- Fix 4: Wrong-org isolation tests ---

async def test_artifact_bytes_wrong_org_returns_none(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    await store.save_artifact(ORG, "abc", "f.txt", b"data", "text/plain")
    assert await store.artifact_bytes("other-org", "abc", "f.txt") is None


async def test_list_runs_excludes_other_orgs(store):
    await store.create_run(RunRecord(id="a", org_id=ORG, url="https://1.test"))
    await store.create_run(RunRecord(id="b", org_id="other-org", url="https://2.test"))
    assert [r.id for r in await store.list_runs(ORG)] == ["a"]
