"""Deterministic login + email-2FA flow.

A login wall is a fixed procedure, not a decision the LLM should drive step-by-step.
When a sign-in page is recognized, ONE call to `complete_login` runs the entire state
machine in Python:

    submit credentials
      -> signed in?                      -> done
      -> an emailed verification code?   -> open ONE webmail tab, sign in, read the
                                            freshest code, close the tab, type the code
                                            into the app, submit, verify it advanced.

The LLM never types the password or the code, never resends, and never sees a partial
state. That is precisely what was causing the resend-spam / random-code failures: the
model was orchestrating a deterministic flow across two tools and looping on uncertainty.

Security: both passwords (app + mailbox) stay in-memory on the BrowserSession and are
redacted out of every status string this module returns. Only the transient one-time code
moves between tabs, and it is never surfaced to the model.
"""

import re

from qa_agent.browser.browser_email import fetch_code_via_browser
from qa_agent.browser.login import enter_2fa_code, find_otp_field, on_login_page, perform_login
from qa_agent.obs import get_logger
from qa_agent.secrets import redact

log = get_logger(__name__)

# Text that marks an *emailed* one-time-code step (Clerk: "Check your email …").
_EMAIL_2FA_TEXT = re.compile(
    r"check your email|enter the (?:code|verification)|verification code|"
    r"code we (?:sent|emailed)|we'?ve sent|didn'?t receive a code|"
    r"one[\s-]?time (?:code|password)|two[\s-]?factor",
    re.I,
)
# The app's rejection message after a bad/expired code (Clerk returns 422 + this text).
_BAD_CODE = re.compile(
    r"incorrect code|invalid code|wrong code|code (?:is|was) incorrect|that code", re.I
)


async def _page_text(page) -> str:
    try:
        return await page.inner_text("body")
    except Exception:
        return ""


async def _needs_email_code(page) -> bool:
    """True if the page is sitting on an emailed-verification-code step."""
    if await find_otp_field(page):
        return True
    return bool(_EMAIL_2FA_TEXT.search(await _page_text(page)))


def _redact_all(text: str, creds, account) -> str:
    text = redact(text, creds)
    if account and account.password:
        text = text.replace(account.password, "***")
    return text


def _auth_failure_hint(session) -> str:
    """Surface the most relevant captured auth-API 4xx (e.g. Clerk's 422 on a bad password)
    to explain a silent credential rejection. Derived only from already-captured evidence."""
    for req in reversed(getattr(session, "failed_requests", []) or []):
        u = (req.get("url") or "").lower()
        if "sign_in" in u or "sign-in" in u or "accounts.dev" in u or "/login" in u:
            return (
                f" The authentication API returned HTTP {req.get('status')}, which usually "
                "means the password was rejected or the account requires additional verification."
            )
    return ""


async def complete_login(session, settings) -> str:
    """Run the full credential + email-2FA flow on session.page. Returns a NON-sensitive,
    agent-facing status string. Never raises — failures become Blocked coverage-gap text."""
    creds = session.credentials
    if not creds:
        log.warning("auth: no credentials supplied — login not possible")
        return (
            "No credentials were supplied for this run, so login is not possible. "
            "Record login as a coverage gap (Blocked) and report what is visible pre-auth."
        )
    account = session.email_account
    log.info("auth: starting login for %s (email-2FA mailbox: %s)",
             creds.username, account.address if account else "none supplied")

    # 1) Submit credentials.
    try:
        await perform_login(session.page, creds)
    except Exception as exc:
        log.warning("auth: credential submission failed: %s", redact(str(exc), creds))
        return redact(f"login form not found or submission failed: {exc}", creds)

    await session.page.wait_for_timeout(2500)  # let the app react (advance to dashboard or 2FA)
    if not await _needs_email_code(session.page):
        # No 2FA step. Before declaring success, CONFIRM we actually left the sign-in flow —
        # a rejected password (Clerk 422) keeps us on the credential screen and must NOT be
        # misreported as 'login complete' (that falsely tells the agent it is authenticated).
        if await on_login_page(session.page):
            log.warning(
                "auth: credentials submitted but still on the sign-in flow at %s — login failed",
                session.page.url,
            )
            return (
                "submitted the provided credentials but the app is still on the sign-in "
                "screen, so login did not succeed (the password may be incorrect or the "
                "account may require additional verification)."
                + _auth_failure_hint(session)
                + " Record login as a coverage gap (Blocked) and test only what is visible "
                "before authentication."
            )
        log.info("auth: no 2FA step detected — login complete; now at %s", session.page.url)
        return f"login complete; now at {session.page.url}"

    # 2) An emailed verification code is required.
    log.info("auth: detected an emailed-verification (2FA) step")
    if not account:
        log.warning("auth: 2FA required but no mailbox supplied — Blocked")
        return (
            "Login reached an email verification (2FA) step, but no email/Outlook login was "
            "supplied, so the code cannot be retrieved. Record 2FA as a coverage gap (Blocked)."
        )

    # 3) Read the freshest code from webmail in a throwaway tab (deterministic; no resend).
    log.info("auth: fetching the verification code from webmail")
    try:
        code = await fetch_code_via_browser(
            session.context, account, webmail_url=settings.webmail_url
        )
    except Exception as exc:
        log.warning("auth: webmail sign-in failed: %s", _redact_all(str(exc), creds, account))
        return _redact_all(
            f"reached the email 2FA step but signing in to webmail failed: {exc}. "
            "Record 2FA as a coverage gap (Blocked).",
            creds,
            account,
        )
    if not code:
        log.warning("auth: no verification-code email found in time — Blocked")
        return (
            "reached the email 2FA step and signed in to webmail, but no verification-code "
            "email was found in time. Record 2FA as a coverage gap (Blocked)."
        )

    # 4) Enter the code into the app and confirm it advanced.
    try:
        await enter_2fa_code(session.page, code)
    except Exception as exc:
        return _redact_all(
            f"retrieved the emailed code but could not enter it into the verification "
            f"field: {exc}. Record 2FA as a coverage gap (Blocked).",
            creds,
            account,
        )

    await session.page.wait_for_timeout(2500)
    if _BAD_CODE.search(await _page_text(session.page)):
        log.warning("auth: app reported the code was incorrect/expired — Blocked")
        return (
            "entered the emailed verification code but the app reported it was incorrect "
            "(it may have expired). Record 2FA as a coverage gap (Blocked)."
        )
    if await _needs_email_code(session.page) or await on_login_page(session.page):
        log.warning("auth: still on the verification/sign-in step after the code — Blocked")
        return (
            "entered the emailed verification code but the app is still on the verification "
            "step. Record 2FA as a coverage gap (Blocked)."
        )
    log.info("auth: email 2FA cleared — login complete; now at %s", session.page.url)
    return f"login complete (email 2FA cleared); now at {session.page.url}"
