import pytest

from qa_agent.browser.session import BrowserSession
from qa_agent.browser.tools import make_browser_tools
from qa_agent.config import Settings


@pytest.mark.browser
async def test_session_navigates_and_captures(tmp_path, fixture_base_url):
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/sample_app.html")
        assert await session.page.title() == "Sample App"
        await session.page.click("#boom")
        await session.page.wait_for_timeout(400)
        assert any("synthetic console error" in m for m in session.console_errors)
        assert any(r["status"] >= 400 for r in session.failed_requests)
    finally:
        await session.stop()


@pytest.mark.browser
async def test_tools_drive_fixture(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/sample_app.html"})
        rows = await session.build_snapshot()
        name_ref = next(r["ref"] for r in rows if r["role"] == "textbox")
        await tools["type_text"].ainvoke({"ref": name_ref, "text": "demo"})
        make_ref = next(r["ref"] for r in rows if r["name"] == "Create automation")
        await tools["click"].ainvoke({"ref": make_ref, "description": "Create automation"})
        await session.build_snapshot()
        result_text = await session.page.inner_text("#result")
        assert "created: demo" in result_text
        out = await tools["screenshot"].ainvoke({"label": "after-create"})
        assert any(b["type"] == "image_url" for b in out)
    finally:
        await session.stop()


@pytest.mark.browser
async def test_click_blocks_destructive(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path, enable_steering=False)  # allow_destructive defaults False
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/sample_app.html"})
        rows = await session.build_snapshot()
        make_ref = next(r["ref"] for r in rows if r["name"] == "Create automation")
        result = await tools["click"].ainvoke({"ref": make_ref, "description": "Delete project"})
        assert "blocked" in result.lower()
    finally:
        await session.stop()


@pytest.mark.browser
async def test_snapshot_tool_returns_text_and_image_blocks(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        out = await tools["snapshot"].ainvoke({})
        assert isinstance(out, list)
        kinds = [b["type"] for b in out]
        assert "text" in kinds and "image_url" in kinds
        text = next(b["text"] for b in out if b["type"] == "text")
        assert "Search automations" in text and "[s" in text  # ref ids present
    finally:
        await session.stop()


@pytest.mark.browser
async def test_screenshot_tool_returns_image_block_and_writes_png(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        out = await tools["screenshot"].ainvoke({"label": "x"})
        assert isinstance(out, list)
        assert any(b["type"] == "image_url" for b in out)
        # still writes a PNG to disk for the live view
        assert any(p.suffix == ".png" for p in tmp_path.glob("*.png"))
    finally:
        await session.stop()


@pytest.mark.browser
async def test_type_text_targets_named_field_not_first(tmp_path, fixture_base_url, monkeypatch):
    """Regression for 'types email into random boxes': type_text(ref) must land in the field
    the snapshot named, NOT the first input on the page."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        rows = await session.build_snapshot()
        search_ref = next(r["ref"] for r in rows if r["name"] == "Search automations")
        await tools["type_text"].ainvoke({"ref": search_ref, "text": "invoices"})
        # the SEARCH box got the value; the first input (#email) stayed empty
        assert await session.page.input_value("#search") == "invoices"
        assert await session.page.input_value("#email") == ""
    finally:
        await session.stop()


@pytest.mark.browser
async def test_type_text_fills_contenteditable_composer(tmp_path, fixture_base_url, monkeypatch):
    """type_text must work on a contenteditable composer surfaced by the snapshot."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/composer.html"})
        rows = await session.build_snapshot()
        composer_ref = next(r["ref"] for r in rows if r["name"] == "Message Enlaye")
        result = await tools["type_text"].ainvoke({"ref": composer_ref, "text": "summarize the risks"})
        assert "typed into" in result
        assert await session.page.inner_text("#composer") == "summarize the risks"
    finally:
        await session.stop()


@pytest.mark.browser
async def test_type_text_on_non_fillable_is_recoverable_not_fatal(tmp_path, fixture_base_url, monkeypatch):
    """Typing into a non-input element (a button) must return a recoverable string, not raise —
    the original crash was an unguarded fill() on a checkbox aborting the whole run."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/sample_app.html"})
        rows = await session.build_snapshot()
        button_ref = next(r["ref"] for r in rows if r["role"] == "button")
        result = await tools["type_text"].ainvoke({"ref": button_ref, "text": "demo"})
        assert "could not type" in result.lower()
    finally:
        await session.stop()


@pytest.mark.browser
async def test_snapshot_on_closed_page_is_recoverable_not_fatal(tmp_path, fixture_base_url, monkeypatch):
    """Regression: a remote browser (Steel) can close mid-run. snapshot must return a 'session
    ended — finalize your report' string instead of letting Playwright's 'Target page ... has
    been closed' escape and abort the whole graph (which saved an empty report)."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        await session.page.close()  # simulate the mid-run remote-session drop
        result = await tools["snapshot"].ainvoke({})
        text = result if isinstance(result, str) else " ".join(
            b.get("text", "") for b in result if isinstance(b, dict))
        assert "session ended" in text.lower()
        assert "qareport" in text.lower()
    finally:
        await session.stop()


@pytest.mark.browser
async def test_action_on_stale_ref_returns_reobserve_error(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        result = await tools["click"].ainvoke({"ref": "s99-e0", "description": "Save"})
        assert "re-observe" in result.lower() or "re-snapshot" in result.lower()
    finally:
        await session.stop()


async def test_click_block_is_bypassed_when_gate_installed(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    from types import SimpleNamespace
    from qa_agent.config import Settings
    from qa_agent.browser.tools import make_browser_tools

    settings = Settings(enable_steering=True, allow_destructive=False)
    clicked = {"n": 0}

    class _Loc:
        async def click(self):
            clicked["n"] += 1

    session = SimpleNamespace(resolve_ref=lambda ref: _Loc())
    # gate_risky_clicks=True == "the approval gate is installed upstream" -> don't double-block.
    tools = {t.name: t for t in make_browser_tools(session, settings, gate_risky_clicks=True)}
    out = await tools["click"].ainvoke({"ref": "s1-e0", "description": "Delete project"})
    assert "BLOCKED" not in out
    assert clicked["n"] == 1


async def test_click_fails_closed_without_gate(monkeypatch):
    """Fail-closed: even with steering enabled in settings, the tool hard-blocks a
    destructive click unless the caller proves the gate is installed (gate_risky_clicks)."""
    monkeypatch.setenv("OPENROUTER", "k")
    from types import SimpleNamespace
    from qa_agent.config import Settings
    from qa_agent.browser.tools import make_browser_tools

    settings = Settings(enable_steering=True, allow_destructive=False)
    session = SimpleNamespace(resolve_ref=lambda ref: SimpleNamespace())
    tools = {t.name: t for t in make_browser_tools(session, settings)}  # default gate=False
    out = await tools["click"].ainvoke({"ref": "s1-e0", "description": "Delete project"})
    assert "BLOCKED" in out


async def test_click_still_blocks_when_steering_off(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    from types import SimpleNamespace
    from qa_agent.config import Settings
    from qa_agent.browser.tools import make_browser_tools

    settings = Settings(enable_steering=False, allow_destructive=False)
    session = SimpleNamespace(resolve_ref=lambda ref: SimpleNamespace())
    tools = {t.name: t for t in make_browser_tools(session, settings)}
    out = await tools["click"].ainvoke({"ref": "s1-e0", "description": "Delete project"})
    assert "BLOCKED" in out
