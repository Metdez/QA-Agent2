import pytest

from qa_agent.browser.auth_flow import complete_login
from qa_agent.browser.session import BrowserSession
from qa_agent.config import Settings
from qa_agent.inbox import EmailAccount
from qa_agent.secrets import Credentials


@pytest.mark.browser
async def test_login_then_snapshot_on_app_tab(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path,
                        webmail_url=f"{fixture_base_url}/webmail.html")
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    session.credentials = Credentials("user@enlaye.com", "app-pw")
    session.email_account = EmailAccount("qa@outlook.com", "app-pass")
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/clerk_2fa_app.html")
        status = await complete_login(session, settings)
        assert "login complete" in status.lower()
        # the app tab survived the 2nd-tab webmail flow; snapshot works on it
        rows = await session.build_snapshot()
        assert isinstance(rows, list)
        assert session.page.url.endswith("dashboard.html")
    finally:
        await session.stop()
