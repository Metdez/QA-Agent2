from unittest.mock import AsyncMock, patch
from qa_agent.store.local import LocalRunStore
from qa_agent.store.types import RunRecord


async def test_sweep_releases_steel_sessions(tmp_path):
    store = LocalRunStore(tmp_path)
    await store.create_run(RunRecord(id="r1", org_id="o1", url="https://x", status="running", steel_session_id="sess-1"))
    await store.create_run(RunRecord(id="r2", org_id="o1", url="https://x", status="running"))  # no steel id
    with patch("qa_agent.browser.steel.release_session", new=AsyncMock()) as rel:
        n = await store.sweep_orphans(steel_api_key="ste-k", steel_api_base="")
    assert n == 2  # both runs swept
    rel.assert_awaited_once()  # only the one WITH a steel_session_id released
    assert rel.await_args.args[0] == "sess-1"


async def test_sweep_no_key_skips_release(tmp_path):
    store = LocalRunStore(tmp_path)
    await store.create_run(RunRecord(id="r3", org_id="o1", url="https://x", status="running", steel_session_id="sess-9"))
    with patch("qa_agent.browser.steel.release_session", new=AsyncMock()) as rel:
        await store.sweep_orphans()  # no key
    rel.assert_not_awaited()
