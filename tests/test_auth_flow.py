import pytest

from qa_agent.browser.auth_flow import complete_login
from qa_agent.browser.session import BrowserSession
from qa_agent.config import Settings
from qa_agent.inbox import EmailAccount
from qa_agent.secrets import Credentials


async def test_complete_login_without_credentials_is_coverage_gap(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)  # no creds, not started
    status = await complete_login(session, settings)
    assert "no credentials" in status.lower()
    assert "coverage gap" in status.lower()


@pytest.mark.browser
async def test_complete_login_clears_email_2fa_end_to_end(
    tmp_path, fixture_base_url, monkeypatch
):
    """The crown-jewel test: creds -> emailed-code step -> read code from webmail -> enter it
    -> signed in. The whole flow is deterministic; no LLM and no resend involved."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(
        headless=True,
        artifacts_dir=tmp_path,
        webmail_url=f"{fixture_base_url}/webmail.html",
    )
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    session.credentials = Credentials("user@enlaye.com", "app-pw")
    session.email_account = EmailAccount("qa@outlook.com", "app-pass")
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/clerk_2fa_app.html")
        status = await complete_login(session, settings)
        assert "login complete" in status.lower()
        assert session.page.url.endswith("dashboard.html")
        # neither password may appear in the agent-facing status
        assert "app-pw" not in status and "app-pass" not in status
    finally:
        await session.stop()


@pytest.mark.browser
async def test_complete_login_blocks_when_credentials_rejected(
    tmp_path, fixture_base_url, monkeypatch
):
    """Regression: a rejected password (the live Clerk 422 case) leaves the browser ON the
    sign-in screen. complete_login MUST report failure — never a false 'login complete' —
    so the runner does not tell the agent it is authenticated."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    session.credentials = Credentials("demo@example.com", "wrong-password")
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/login_app.html")
        status = await complete_login(session, settings)
        assert "login complete" not in status.lower(), f"false success: {status!r}"
        assert "blocked" in status.lower() or "coverage gap" in status.lower()
        assert "wrong-password" not in status  # password never leaks into the status
    finally:
        await session.stop()


@pytest.mark.browser
async def test_complete_login_succeeds_when_credentials_accepted(
    tmp_path, fixture_base_url, monkeypatch
):
    """Guard against false negatives: valid creds that redirect off the sign-in flow must
    still be reported as 'login complete'."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    session.credentials = Credentials("demo@example.com", "secret")
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/login_app.html")
        status = await complete_login(session, settings)
        assert "login complete" in status.lower(), status
        assert session.page.url.endswith("dashboard.html")
    finally:
        await session.stop()


@pytest.mark.browser
async def test_complete_login_blocks_when_no_email_account_for_2fa(
    tmp_path, fixture_base_url, monkeypatch
):
    """Reaching an emailed-code step with no mailbox supplied is a clean Blocked gap —
    NOT a guess, a resend, or a hang."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    session.credentials = Credentials("user@enlaye.com", "app-pw")  # no email_account
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/clerk_2fa_app.html")
        status = await complete_login(session, settings)
        assert "coverage gap" in status.lower()
        assert "no email" in status.lower()
    finally:
        await session.stop()
