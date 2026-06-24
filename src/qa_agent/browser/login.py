"""Credential-driven login.

Credentials live in-memory on the BrowserSession and are filled directly into the page.
They are NEVER passed to the LLM, returned to the agent, or logged. The `login` browser
tool (browser/tools.py) calls `perform_login` with no model-supplied arguments.
"""

from qa_agent.obs import get_logger, mask_code
from qa_agent.secrets import Credentials

log = get_logger(__name__)

# Ordered by specificity; the first visible match wins. `input[type="text"]` is a
# last-resort email guess for forms that don't type their email field.
_EMAIL_SELECTORS = (
    'input[type="email"]',
    'input[name="email"]',
    'input[name="identifier"]',
    'input[autocomplete="username"]',
    'input[type="text"]',
)
_PASSWORD_SELECTORS = (
    'input[type="password"]',
    'input[name="password"]',
    'input[autocomplete="current-password"]',
)
_ANY_LOGIN_FIELD = ", ".join(_EMAIL_SELECTORS + _PASSWORD_SELECTORS)
_PASSWORD_CSS = ", ".join(_PASSWORD_SELECTORS)
_SUBMIT_NAMES = ("Continue", "Sign in", "Log in", "Login", "Submit", "Next", "Verify")

# One-time-code inputs. Clerk renders a single autocomplete="one-time-code" input (visually
# segmented); other apps use name="code"/"otp". Focusing the first and typing the digits
# fills segmented cells naturally, so a single selector list covers both shapes.
_OTP_SELECTORS = (
    'input[autocomplete="one-time-code"]',
    'input[name="code"]',
    'input[name="otp"]',
    'input[data-otp-input]',
    'input[aria-label*="code" i]',
    'input[aria-label*="verification" i]',
    'input[inputmode="numeric"]',
)
_ANY_OTP_FIELD = ", ".join(_OTP_SELECTORS)


async def _first_present(page, selectors) -> str | None:
    for sel in selectors:
        el = await page.query_selector(sel)
        if el and await el.is_visible():
            return sel
    return None


async def _submit(page) -> None:
    """Click a visible submit button (by accessible name), falling back to Enter."""
    for name in _SUBMIT_NAMES:
        btn = page.get_by_role("button", name=name, exact=False)
        try:
            if await btn.count() and await btn.first.is_visible():
                await btn.first.click()
                return
        except Exception:
            pass
    await page.keyboard.press("Enter")


async def perform_login(page, creds: Credentials, *, timeout_ms: int = 15000) -> str:
    """Fill + submit a login form, handling single-page and two-step (email→password) flows.

    Waits for the login UI to actually mount — SPAs (e.g. Clerk-backed apps like Enlaye)
    client-side redirect and render the form *after* DOMContentLoaded, so an immediate
    selector query finds nothing. Returns a NON-sensitive status string. Raises only if no
    login form ever appears within `timeout_ms`.
    """
    log.info("login: waiting for a login form (<=%dms) at %s", timeout_ms, page.url)
    await page.wait_for_selector(_ANY_LOGIN_FIELD, timeout=timeout_ms)

    email_sel = await _first_present(page, _EMAIL_SELECTORS)
    if email_sel:
        await page.fill(email_sel, creds.username)
        log.info("login: filled email (%s) as %s", email_sel, creds.username)

    pw_sel = await _first_present(page, _PASSWORD_SELECTORS)
    if not pw_sel:
        # Two-step flow: submit the email to reveal the password field.
        log.info("login: no password field yet — submitting email to reveal it (two-step)")
        await _submit(page)
        try:
            await page.wait_for_selector(_PASSWORD_CSS, timeout=timeout_ms)
        except Exception:
            log.info("login: password field did not appear after the email step")
        pw_sel = await _first_present(page, _PASSWORD_SELECTORS)

    if pw_sel:
        await page.fill(pw_sel, creds.password)
        log.info("login: filled password (%s) — submitting", pw_sel)
        await _submit(page)
    else:
        log.warning("login: never found a password field")

    try:
        await page.wait_for_load_state("networkidle", timeout=timeout_ms)
    except Exception:
        pass
    log.info("login: submitted; now at %s", page.url)
    return f"login submitted; now at {page.url}"


# URL fragments that mean the browser is still inside an auth / sign-in flow. `accounts.dev`
# is Clerk's hosted domain; the rest cover same-domain login routes. Kept lowercase.
_LOGIN_URL_MARKERS = (
    "accounts.dev",
    "/sign-in",
    "/sign-up",
    "/login",
    "factor-one",
    "factor-two",
    "/factor",
)


async def on_login_page(page) -> bool:
    """True if the browser is STILL on a sign-in / credential screen.

    Used to verify a login attempt actually left the auth flow before declaring success —
    a rejected password (Clerk returns 422) keeps you here. Detection is by URL marker OR a
    visible PASSWORD field. We deliberately do NOT use the email/text selectors here: an
    authenticated app page routinely has text inputs (search boxes), which would false-positive.
    """
    url = (page.url or "").lower()
    if any(marker in url for marker in _LOGIN_URL_MARKERS):
        return True
    return bool(await _first_present(page, _PASSWORD_SELECTORS))


async def find_otp_field(page) -> str | None:
    """Return a selector for a visible one-time-code input, or None if there isn't one."""
    return await _first_present(page, _OTP_SELECTORS)


async def enter_2fa_code(page, code: str, *, timeout_ms: int = 15000) -> None:
    """Type a verification code into the OTP field and submit.

    Focuses the first OTP cell and types the digits (which advances through segmented
    inputs), then clicks a verify/continue button. Raises if no OTP input ever appears.
    """
    sel = await find_otp_field(page)
    if not sel:
        await page.wait_for_selector(_ANY_OTP_FIELD, timeout=timeout_ms)
        sel = await find_otp_field(page)
    if not sel:
        raise RuntimeError("no verification-code input appeared")

    log.info("2fa: entering code %s into %s", mask_code(code), sel)
    el = await page.query_selector(sel)
    await el.click()
    try:
        await el.fill("")  # clear any pre-filled value on single inputs
    except Exception:
        pass
    await page.keyboard.type(code, delay=60)  # fills segmented cells one digit at a time
    # Many OTP widgets auto-submit on the final digit; clicking a button is a safe no-op then.
    await _submit(page)
    log.info("2fa: code submitted; now at %s", page.url)
