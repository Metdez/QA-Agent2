"""End-to-end Steel Cloud check (gated): connect over CDP to a real Steel session,
snapshot a stable public page, and assert the snapshot/ref engine produces the SAME
(role, name) set as local Chromium. Skips when STEEL_API is unset.

A remote Steel browser cannot reach local file:// fixtures, so this uses a public URL.
"""
import pytest

pytestmark = pytest.mark.browser

_URL = "https://example.com"


def _steel_settings():
    from qa_agent.config import Settings
    base = Settings()  # reads .env → STEEL_API maps to steel_api_key
    if not base.steel_api_key:
        pytest.skip("no STEEL_API key in env/.env — Steel browser test skipped")
    return Settings(_env_file=None, use_steel=True,
                    steel_api_key=base.steel_api_key, steel_api_base=base.steel_api_base)


def _sig(rows):
    return {(r["role"], r["name"]) for r in rows}


async def test_steel_connects_and_snapshot_matches_local(tmp_path):
    from qa_agent.browser.session import BrowserSession
    settings = _steel_settings()

    # Steel (remote, over CDP)
    remote = BrowserSession(headless=True, artifacts_dir=tmp_path, settings=settings)
    await remote.start()
    try:
        assert remote._steel is not None
        assert remote.steel_debug_url and "/player" in remote.steel_debug_url
        await remote.page.goto(_URL, wait_until="domcontentloaded")
        steel_rows = await remote.build_snapshot()
    finally:
        await remote.stop()

    # Local Chromium
    local = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await local.start()
    try:
        await local.page.goto(_URL, wait_until="domcontentloaded")
        local_rows = await local.build_snapshot()
    finally:
        await local.stop()

    assert _sig(local_rows) == _sig(steel_rows), (
        f"snapshot parity gap — local-only={_sig(local_rows) - _sig(steel_rows)} "
        f"steel-only={_sig(steel_rows) - _sig(local_rows)}")
