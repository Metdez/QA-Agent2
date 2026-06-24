import pytest

from qa_agent.browser.session import BrowserSession
from qa_agent.browser.tools import make_browser_tools
from qa_agent.config import Settings
from qa_agent.secrets import Credentials


@pytest.mark.browser
async def test_login_tool_authenticates_and_hides_password(
    tmp_path, fixture_base_url, monkeypatch
):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    session.credentials = Credentials("demo@example.com", "secret")
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/login_app.html"})
        result = await tools["login"].ainvoke({})
        # login navigated us past the sign-in wall to the protected page
        assert session.page.url.endswith("dashboard.html")
        # read_text is now ref-based; #welcome is a non-interactive banner, so verify the
        # logged-in page content directly (mirrors the ref-era tool tests).
        text = await session.page.inner_text("#welcome")
        assert "Welcome back" in text
        # the password must never appear in the tool's returned status
        assert "secret" not in result
    finally:
        await session.stop()


async def test_login_tool_without_credentials_is_coverage_gap(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    # No credentials and no browser start — the tool short-circuits before touching the page.
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    tools = {t.name: t for t in make_browser_tools(session, settings)}
    result = await tools["login"].ainvoke({})
    assert "no credentials" in result.lower()
    assert "coverage gap" in result.lower()
