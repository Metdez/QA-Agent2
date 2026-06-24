import pytest

from qa_agent.browser.browser_email import fetch_code_via_browser
from qa_agent.browser.session import BrowserSession
from qa_agent.inbox import EmailAccount


@pytest.mark.browser
async def test_fetch_code_via_browser_signs_in_and_reads_code(tmp_path, fixture_base_url):
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    app_tab = session.page  # must survive untouched
    try:
        code = await fetch_code_via_browser(
            session.context,
            EmailAccount("qa@outlook.com", "app-pass"),
            webmail_url=f"{fixture_base_url}/webmail.html",
            timeout_s=10,
            poll_interval_s=0,
        )
        assert code == "246810"
        # the throwaway webmail tab was closed; the app tab is still open and unchanged
        assert session.page is app_tab
        assert not app_tab.is_closed()
    finally:
        await session.stop()


@pytest.mark.browser
async def test_fetch_code_via_browser_fails_fast_on_wrong_password(tmp_path, fixture_base_url):
    """Wrong webmail password must fail fast with a clear reason — NOT reload-loop for the
    full timeout (the 'frozen, keeps refreshing Outlook' symptom)."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        with pytest.raises(RuntimeError, match="sign-in did not complete"):
            await fetch_code_via_browser(
                session.context,
                EmailAccount("qa@outlook.com", "wrong"),
                webmail_url=f"{fixture_base_url}/webmail.html",
                timeout_s=2,
                poll_interval_s=0,
            )
    finally:
        await session.stop()


@pytest.mark.browser
async def test_fetch_code_focused_other_split(tmp_path, fixture_base_url):
    """Clerk email lands in OWA 'Other' pivot, not 'Focused'. The agent must switch the
    pivot and still find the code (135791 in this fixture scenario).

    Uses a generous timeout so the mid-poll reload (at timeout/2) never fires before the
    code is found — the real-OWA reload is purely for live-sync stalls and is not needed
    here. The reloaded=True guard set by a successful tab switch also suppresses it."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        code = await fetch_code_via_browser(
            session.context,
            EmailAccount("qa@outlook.com", "app-pass"),
            webmail_url=f"{fixture_base_url}/webmail.html?scenario=focused_other",
            timeout_s=60,
            poll_interval_s=0,
        )
        assert code == "135791"
    finally:
        await session.stop()


@pytest.mark.browser
async def test_fetch_code_delayed_render(tmp_path, fixture_base_url):
    """Inbox renders 1.5 s after login (simulates OWA SPA boot lag). _wait_for_mailbox
    must block until rows are visible before the poll loop reads anything."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        code = await fetch_code_via_browser(
            session.context,
            EmailAccount("qa@outlook.com", "app-pass"),
            webmail_url=f"{fixture_base_url}/webmail.html?scenario=delayed_render",
            timeout_s=15,
            poll_interval_s=0,
        )
        assert code == "246810"
    finally:
        await session.stop()


@pytest.mark.browser
async def test_fetch_code_newer_non_code_email_at_top(tmp_path, fixture_base_url):
    """Row 0 is a newsletter (no code); the Clerk email is row 1. _find_hint_row_and_open
    must scan past row 0 and open the correct message (code 998877)."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        code = await fetch_code_via_browser(
            session.context,
            EmailAccount("qa@outlook.com", "app-pass"),
            webmail_url=f"{fixture_base_url}/webmail.html?scenario=newer_non_code_email",
            timeout_s=15,
            poll_interval_s=0,
        )
        assert code == "998877"
    finally:
        await session.stop()


@pytest.mark.browser
async def test_fetch_code_from_snippet_without_opening_message(tmp_path, fixture_base_url):
    """Code is visible in the row snippet itself. No message open needed; _newest_snippet
    must find and return the code without touching the reading pane."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        code = await fetch_code_via_browser(
            session.context,
            EmailAccount("qa@outlook.com", "app-pass"),
            webmail_url=f"{fixture_base_url}/webmail.html?scenario=snippet_code",
            timeout_s=10,
            poll_interval_s=0,
        )
        assert code == "112233"
    finally:
        await session.stop()
