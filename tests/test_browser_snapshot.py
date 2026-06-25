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
async def test_build_snapshot_enumerates_contenteditable_as_textbox(tmp_path, fixture_base_url):
    """A bare contenteditable composer (no role) is invisible to get_by_role('textbox');
    the second pass must surface it as a typeable textbox ref."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/composer.html")
        rows = await session.build_snapshot()
        composer = [r for r in rows if r["name"] == "Message Enlaye"]
        assert len(composer) == 1
        assert composer[0]["role"] == "textbox"
        assert session.resolve_ref(composer[0]["ref"]) is not None
    finally:
        await session.stop()


@pytest.mark.browser
async def test_contenteditable_with_role_not_double_enumerated(tmp_path, fixture_base_url):
    """A contenteditable that also declares role=textbox is captured by the role pass and
    must NOT be enumerated again by the contenteditable pass."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/composer.html")
        rows = await session.build_snapshot()
        assert len([r for r in rows if r["name"] == "Roled composer"]) == 1
        refs = [r["ref"] for r in rows]
        assert len(refs) == len(set(refs))
    finally:
        await session.stop()


@pytest.mark.browser
async def test_open_modal_masks_page_and_sets_overlay_flag(tmp_path, fixture_base_url):
    """Regression for the false-positive 'chat input inaccessible' defect: opening a modal that
    aria-hides the page drops the composer from get_by_role, and build_snapshot must flag it."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/modal_overlay.html")
        rows = await session.build_snapshot()
        assert any("Ask the Project" in r["name"] for r in rows)  # composer visible, picker closed
        assert session.overlay_open is False

        await session.page.click("#select-files")  # open the file picker (sets aria-hidden on page)
        rows = await session.build_snapshot()
        # composer is masked from the a11y tree but the picker's own controls remain
        assert not any("Ask the Project" in r["name"] for r in rows)
        assert any("Technical Proposal" in r["name"] for r in rows)
        assert session.overlay_open is True  # the agent now gets a warning instead of a "missing" verdict
    finally:
        await session.stop()


@pytest.mark.browser
async def test_dismiss_overlay_restores_masked_composer(tmp_path, fixture_base_url, monkeypatch):
    """dismiss_overlay must close the picker (Escape) so the masked composer returns to the snapshot."""
    from qa_agent.browser.tools import make_browser_tools
    from qa_agent.config import Settings
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await session.page.goto(f"{fixture_base_url}/modal_overlay.html")
        await session.page.click("#select-files")
        await session.build_snapshot()
        assert session.overlay_open is True

        await tools["dismiss_overlay"].ainvoke({})
        rows = await session.build_snapshot()
        assert session.overlay_open is False
        assert any("Ask the Project" in r["name"] for r in rows)  # composer is reachable again
    finally:
        await session.stop()


@pytest.mark.browser
async def test_snapshot_tool_warns_when_overlay_open(tmp_path, fixture_base_url, monkeypatch):
    """The snapshot tool's text header must carry the overlay warning so the model sees it."""
    from qa_agent.browser.tools import make_browser_tools
    from qa_agent.config import Settings
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await session.page.goto(f"{fixture_base_url}/modal_overlay.html")
        await session.page.click("#select-files")
        out = await tools["snapshot"].ainvoke({})
        text = next(b["text"] for b in out if b["type"] == "text")
        assert "overlay" in text.lower() and "dismiss_overlay" in text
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
