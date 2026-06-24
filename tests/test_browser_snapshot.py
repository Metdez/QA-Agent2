import pytest

from qa_agent.browser.session import BrowserSession


@pytest.mark.browser
async def test_build_snapshot_enumerates_visible_interactive(tmp_path, fixture_base_url):
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/many_inputs.html")
        rows = await session.build_snapshot()
        names = [r["name"] for r in rows]
        roles = {r["role"] for r in rows}
        # visible textboxes, buttons, link enumerated; hidden field excluded
        assert "Search automations" in names
        assert "Email address" in names
        assert "Hidden field" not in names
        assert "textbox" in roles and "button" in roles and "link" in roles
        # every row has a unique ref resolvable on the session
        refs = [r["ref"] for r in rows]
        assert len(refs) == len(set(refs))
        assert session.resolve_ref(refs[0]) is not None
    finally:
        await session.stop()


@pytest.mark.browser
async def test_snapshot_generation_invalidates_old_refs(tmp_path, fixture_base_url):
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/many_inputs.html")
        first = await session.build_snapshot()
        old_ref = first[0]["ref"]
        await session.build_snapshot()  # new generation
        assert session.resolve_ref(old_ref) is None  # stale ref no longer resolves
    finally:
        await session.stop()


@pytest.mark.browser
async def test_screenshot_b64_returns_jpeg_base64(tmp_path, fixture_base_url):
    import base64
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/many_inputs.html")
        b64 = await session.screenshot_b64()
        raw = base64.b64decode(b64)
        assert raw[:3] == b"\xff\xd8\xff"  # JPEG magic bytes
    finally:
        await session.stop()
