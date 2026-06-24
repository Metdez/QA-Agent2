from unittest.mock import AsyncMock, MagicMock, patch
from qa_agent.browser.session import BrowserSession
from qa_agent.config import Settings

async def test_start_uses_steel_when_enabled(tmp_path):
    settings = Settings(_env_file=None, use_steel=True, steel_api_key="ste-k")
    sess = BrowserSession(headless=True, artifacts_dir=tmp_path, settings=settings)
    fake_page = MagicMock()
    fake_browser = MagicMock(contexts=[MagicMock(pages=[fake_page])])
    fake_steel = MagicMock(id="s1", connect_url="wss://connect.steel.dev?apiKey=ste-k&sessionId=s1",
                           debug_url="https://api.steel.dev/v1/sessions/s1/player")
    with patch("qa_agent.browser.session.steel.create_session", AsyncMock(return_value=fake_steel)) as cs, \
         patch("qa_agent.browser.session.async_playwright") as pw_factory:
        pw = AsyncMock()
        pw_factory.return_value.start = AsyncMock(return_value=pw)
        pw.chromium.connect_over_cdp = AsyncMock(return_value=fake_browser)
        await sess.start()
    cs.assert_awaited_once()
    pw.chromium.connect_over_cdp.assert_awaited_once_with("wss://connect.steel.dev?apiKey=ste-k&sessionId=s1")
    assert sess._steel.id == "s1"
    assert sess.steel_debug_url == "https://api.steel.dev/v1/sessions/s1/player"

async def test_start_uses_local_when_disabled(tmp_path):
    sess = BrowserSession(headless=True, artifacts_dir=tmp_path)  # no settings -> local
    fake_page = MagicMock()
    fake_context = MagicMock()
    fake_context.new_page = AsyncMock(return_value=fake_page)
    fake_browser = AsyncMock()
    fake_browser.new_context = AsyncMock(return_value=fake_context)
    with patch("qa_agent.browser.session.async_playwright") as pw_factory:
        pw = AsyncMock()
        pw_factory.return_value.start = AsyncMock(return_value=pw)
        pw.chromium.launch = AsyncMock(return_value=fake_browser)
        await sess.start()
    pw.chromium.launch.assert_awaited_once()
    assert sess._steel is None
