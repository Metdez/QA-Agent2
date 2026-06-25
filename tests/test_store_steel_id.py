from qa_agent.store.local import LocalRunStore
from qa_agent.store.types import RunRecord


async def test_local_store_persists_steel_session_id(tmp_path):
    store = LocalRunStore(tmp_path)
    await store.create_run(RunRecord(id="r1", org_id="o1", url="https://x", steel_session_id="sess-9"))
    got = await store.get_run("o1", "r1")
    assert got.steel_session_id == "sess-9"


async def test_set_steel_session_id_updates(tmp_path):
    store = LocalRunStore(tmp_path)
    await store.create_run(RunRecord(id="r2", org_id="o1", url="https://x"))
    await store.set_steel_session_id("r2", "sess-7")
    got = await store.get_run("o1", "r2")
    assert got.steel_session_id == "sess-7"
