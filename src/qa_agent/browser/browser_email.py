"""Browser-based email 2FA.

When IMAP basic auth is unavailable (modern auth / app passwords disabled — the default on
many Microsoft 365 tenants, e.g. enlaye.com), open a second browser tab, sign in to webmail
with the operator's email login, and read the verification code from the inbox visually.

The email password is typed into the webmail login form by THIS code (via perform_login) —
it is never exposed to the LLM. Only the extracted, one-time code is returned to the agent.
All work happens on a throwaway tab; the app's tab (session.page) is never touched.
"""

import asyncio
import re

from qa_agent.browser.login import perform_login
from qa_agent.inbox import EmailAccount, extract_code
from qa_agent.obs import get_logger
from qa_agent.secrets import Credentials

log = get_logger(__name__)

# A still-visible password field after sign-in means sign-in did NOT take — reloading the
# page forever won't help, so we bail with a precise reason instead of freezing.
_PASSWORD_FIELD = 'input[type="password"]'

# Microsoft's primary-action button: "Next" / "Sign in" / and the "Stay signed in?" => "Yes"
# the user kept getting stuck on. They all share id=idSIButton9, so one selector clears them.
_PRIMARY_BTN = "input#idSIButton9, button#idSIButton9"

# Candidate selectors for message rows across OWA versions. Tried in order; first visible wins.
# - role="option" is the canonical OWA 2019+/M365 mail-list row ARIA role.
# - role="listitem" covers some OWA variants and classic OWA.
# - [aria-label="Message list"] scope narrows to the inbox region on pages that also use
#   role="option" elsewhere (e.g. the navigation rail).
# - tr[aria-label] covers legacy OWA / Outlook on the web classic view.
# - div[class*="jEpjT"] and similar hashed class selectors are intentionally NOT used —
#   they break with every OWA deploy; role attributes are stable across OWA versions.
_MSG_SELECTORS = (
    '[aria-label="Message list"] [role="option"]',
    '[aria-label="Mail list"] [role="option"]',
    'div[role="listbox"] [role="option"]',
    'div[role="option"]',
    '[aria-label="Message list"] [role="listitem"]',
    'div[role="list"] [role="listitem"]',
    'tr[role="option"]',
    'tr[aria-label]',
)

# Where the opened message's body renders — extract the code from HERE, not the whole page,
# so older code emails still listed in the message pane can't supply a stale number.
# Tried in specificity order: narrow reading-pane containers before wide fallbacks.
_READING_PANE_SELECTORS = (
    'div[aria-label="Reading Pane"]',
    'div[aria-label*="Reading pane" i]',
    'div[aria-label*="Message body" i]',
    'div[role="document"]',
    # OWA sometimes wraps the body in a region with a dynamic aria-label including the subject
    'div[role="region"][aria-label]',
    'div[role="main"]',
)

# If the mailbox demands its OWN interactive MFA, we can't satisfy it autonomously — bail fast
# with a precise error instead of polling a never-arriving inbox for the full timeout.
_OWN_MFA = re.compile(
    r"approve a request|approve sign[\s-]?in|enter the (?:code|number) (?:displayed|shown)|"
    r"we (?:texted|called|sent a (?:text|code))|verify your identity|authenticator app|"
    r"open your authenticator",
    re.I,
)

# Hint words that suggest a message row is a verification/login email — used to skip rows
# that are clearly not from the authentication flow when scanning the message list.
_ROW_HINT_RE = re.compile(
    r"verif|sign[\s-]?in|log[\s-]?in|security|one[\s-]?time|otp|2fa|two[\s-]?factor|"
    r"access|code|clerk|enlaye|confirm",
    re.I,
)

# How long to wait for the reading pane to populate after opening a message.
# OWA fetches the full message body from the server; 8 s is generous but not punishing
# because we only pay this cost when the snippet read didn't already yield a code.
_PANE_POPULATE_TIMEOUT_MS = 8000
# Minimum non-whitespace characters we require before treating reading-pane text as settled.
_PANE_MIN_CHARS = 20


async def _dismiss_interstitials(page, rounds: int = 3, timeout_ms: int = 2000) -> None:
    """Click Microsoft's chained primary buttons (e.g. 'Stay signed in?' => Yes) until none
    remain. Returns as soon as a round finds no button, so it's cheap when there are none."""
    for i in range(rounds):
        try:
            await page.wait_for_selector(_PRIMARY_BTN, timeout=timeout_ms)
            btn = await page.query_selector(_PRIMARY_BTN)
            if btn and await btn.is_visible():
                await btn.click()
                await page.wait_for_load_state("domcontentloaded")
                log.info("webmail: clicked a Microsoft interstitial (round %d); now at %s",
                         i + 1, page.url)
                continue
        except Exception:
            pass
        return


async def _all_message_rows(page) -> list:
    """Return all visible message-row elements using the first selector that yields any."""
    for sel in _MSG_SELECTORS:
        try:
            elements = await page.query_selector_all(sel)
            visible = []
            for el in elements:
                try:
                    if await el.is_visible():
                        visible.append(el)
                except Exception:
                    pass
            if visible:
                return visible
        except Exception:
            pass
    return []


async def _open_first_message(page) -> None:
    """Click the topmost (newest) message so its body appears in the reading pane.

    After clicking, waits for the pane to actually populate rather than sleeping a
    fixed 1.2 s — OWA fetches the full message body asynchronously and 1.2 s is
    unreliable on a cold session or slow connection.
    """
    rows = await _all_message_rows(page)
    if not rows:
        return
    try:
        await rows[0].click()
    except Exception:
        return
    # Wait for ANY reading-pane selector to become non-empty. We poll the candidates
    # rather than using wait_for_selector because we need text content, not just DOM
    # presence — OWA sometimes renders an empty container before streaming the body.
    deadline_ms = _PANE_POPULATE_TIMEOUT_MS
    step_ms = 200
    elapsed = 0
    while elapsed < deadline_ms:
        pane_text = await _reading_pane_text(page)
        if len(pane_text.strip()) >= _PANE_MIN_CHARS:
            return
        await page.wait_for_timeout(step_ms)
        elapsed += step_ms
    # Timed out but don't raise — caller will see empty pane and continue polling.


async def _reading_pane_text(page) -> str:
    """Text of the open message's body only (empty if no reading pane is shown yet)."""
    for sel in _READING_PANE_SELECTORS:
        try:
            el = await page.query_selector(sel)
            if el and await el.is_visible():
                text = await el.inner_text()
                if text.strip():
                    return text
        except Exception:
            pass
    return ""


async def _page_text(page) -> str:
    try:
        return await page.inner_text("body")
    except Exception:
        return ""


async def _wait_for_mailbox(page, *, timeout_ms: int = 45000) -> bool:
    """Block until OWA finishes its (slow, cold-session) SPA boot and renders the message
    list. Reading before this point is why every poll used to see 0 chars — the heavy
    Outlook web app hadn't painted its inbox yet.

    After a mid-poll reload or a Focused/Other pivot switch we call this again so the loop
    never reads a still-booting DOM.

    IMPORTANT: page.wait_for_selector(state="visible") resolves to the FIRST DOM match for
    a selector, which may be a hidden element (e.g. focused-pane rows when Other is active).
    We therefore poll with query_selector_all + is_visible() to correctly detect ANY visible
    row, not just the first one in DOM order.
    """
    import time
    deadline = time.monotonic() + timeout_ms / 1000.0
    step_ms = 250
    while time.monotonic() < deadline:
        for sel in _MSG_SELECTORS:
            try:
                elements = await page.query_selector_all(sel)
                for el in elements:
                    try:
                        if await el.is_visible():
                            return True
                    except Exception:
                        pass
            except Exception:
                pass
        await page.wait_for_timeout(step_ms)
    return False


async def _newest_snippet(page) -> str:
    """Text of the newest (topmost) message-list row — its subject + preview.

    Clerk puts the code in the preview ('123456 is your verification code'), so we can
    often read it here without opening anything; reading only the TOP row avoids picking
    up a stale older code from a different row.

    Returns empty string if no rows are visible (inbox still booting).
    """
    rows = await _all_message_rows(page)
    if not rows:
        return ""
    try:
        text = await rows[0].inner_text()
        return text if text.strip() else ""
    except Exception:
        return ""


async def _find_hint_row_and_open(page) -> str:
    """Scan up to the first N message rows looking for one that looks like a verification
    email (subject/preview matches _ROW_HINT_RE). If found, open it and return its pane
    text. Falls back to opening the topmost row if no hinted row is found.

    This protects against the case where a newer non-verification email (e.g. a newsletter)
    arrives AFTER the Clerk email and becomes row 0, which would make _newest_snippet return
    empty (no code-adjacent digits) and _open_first_message open the wrong message.
    """
    rows = await _all_message_rows(page)
    if not rows:
        return ""

    target = rows[0]  # default: newest row
    for row in rows[:5]:  # scan top-5 rows; don't scan the entire inbox
        try:
            text = await row.inner_text()
            if _ROW_HINT_RE.search(text):
                target = row
                break
        except Exception:
            pass

    try:
        await target.click()
    except Exception:
        return ""

    # Wait for pane to populate (same strategy as _open_first_message).
    deadline_ms = _PANE_POPULATE_TIMEOUT_MS
    step_ms = 200
    elapsed = 0
    while elapsed < deadline_ms:
        pane_text = await _reading_pane_text(page)
        if len(pane_text.strip()) >= _PANE_MIN_CHARS:
            return pane_text
        await page.wait_for_timeout(step_ms)
        elapsed += step_ms
    return await _reading_pane_text(page)


async def _try_other_inbox(page) -> bool:
    """OWA splits the inbox into Focused/Other and Clerk's verification mail frequently lands
    in 'Other'. Best-effort: click the Other pivot so its newest row becomes readable.

    Real OWA uses role="tab" with accessible names "Focused" and "Other" inside a tablist.
    Some OWA builds use button elements or anchor tags with the same names. We try multiple
    approaches in order of specificity.

    Returns True if we successfully clicked the Other pivot and the inbox re-rendered.
    """
    # Strategy 1: Playwright role-based locator — covers properly structured OWA tablist.
    for role in ("tab", "button"):
        for name in ("Other", "Other inbox"):
            try:
                el = page.get_by_role(role, name=name, exact=False)
                if await el.count() and await el.first.is_visible():
                    await el.first.click()
                    await _wait_for_mailbox(page, timeout_ms=8000)
                    log.info("webmail: switched to '%s' inbox pivot (role=%s)", name, role)
                    return True
            except Exception:
                pass

    # Strategy 2: CSS attribute selector — handles role="tab" elements that Playwright's
    # get_by_role may not resolve due to ARIA tree quirks (e.g. dynamic tablist containers).
    _OTHER_CSS = (
        '[role="tab"][aria-label*="Other" i]',
        '[role="tab"]:not([aria-label*="Focused" i])',  # catches unlabeled Other tab
    )
    for sel in _OTHER_CSS:
        try:
            elements = await page.query_selector_all(sel)
            for el in elements:
                if not await el.is_visible():
                    continue
                text = (await el.inner_text()).strip()
                # Confirm it's the Other pivot (not Focused or an unrelated tab)
                if "focused" in text.lower():
                    continue
                if text and ("other" in text.lower() or not text):
                    await el.click()
                    await _wait_for_mailbox(page, timeout_ms=8000)
                    log.info("webmail: switched to Other pivot via CSS '%s'", sel)
                    return True
        except Exception:
            pass

    # Strategy 3: Text content match — broadest fallback for any DOM shape.
    for exact_text in ("Other", "Other inbox"):
        try:
            el = page.get_by_text(exact_text, exact=True)
            if await el.count() and await el.first.is_visible():
                await el.first.click()
                await _wait_for_mailbox(page, timeout_ms=8000)
                log.info("webmail: switched to 'Other' inbox pivot (by text '%s')", exact_text)
                return True
        except Exception:
            pass

    return False


async def fetch_code_via_browser(
    context,
    account: EmailAccount,
    *,
    webmail_url: str,
    timeout_s: float = 150.0,
    poll_interval_s: float = 5.0,
) -> str | None:
    """Open a tab, sign in to webmail, and return the latest verification code (or None).

    Uses its own page and closes it — the caller's existing tabs are never touched. Raises
    only if sign-in itself fails (no login form, bad redirect); returns None if signed in but
    no code email is found within `timeout_s`.
    """
    page = await context.new_page()
    try:
        log.info("webmail: opening tab -> %s", webmail_url)
        await page.goto(webmail_url, wait_until="domcontentloaded")
        # Sign in. perform_login handles the Microsoft email -> Next -> password -> Sign in flow.
        log.info("webmail: signing in as %s", account.address)
        await perform_login(
            page, Credentials(account.address, account.password), timeout_ms=30000
        )
        await _dismiss_interstitials(page)  # clear "Stay signed in?" etc.
        log.info("webmail: after sign-in; now at %s", page.url)

        # If the mailbox itself demands interactive MFA, stop now with a clear reason.
        if _OWN_MFA.search(await _page_text(page)):
            log.warning("webmail: mailbox requires its own interactive MFA — aborting")
            raise RuntimeError(
                "the mailbox sign-in requires its own interactive MFA (phone/authenticator), "
                "which cannot be completed automatically"
            )
        # A lingering password field => sign-in failed; don't reload-loop for 2 minutes.
        pw = await page.query_selector(_PASSWORD_FIELD)
        if pw and await pw.is_visible():
            log.warning("webmail: still on a login/password screen — sign-in did not complete")
            raise RuntimeError(
                "webmail sign-in did not complete (still on a login/password screen) — the "
                "mailbox login may be wrong, or the mailbox isn't on this webmail host"
            )

        # OWA is a heavy SPA: wait for the inbox to actually render before reading, otherwise
        # every poll sees an empty DOM. Critically, do NOT full-reload on every poll — a cold
        # reload restarts this boot and the list never settles (the old bug: 23 polls, all
        # 0 chars). OWA streams newly-arrived mail into the open page on its own.
        if not await _wait_for_mailbox(page):
            log.warning("webmail: inbox did not render after sign-in — cannot read mail")
            return None

        loop = asyncio.get_running_loop()
        deadline = loop.time() + timeout_s
        reloaded = False
        checked_other = False
        poll = 0
        while True:
            poll += 1

            # 1) Read the freshest row's snippet (subject + preview) — code is often here.
            snippet = await _newest_snippet(page)
            code = extract_code("", snippet)

            # 2) Fallback: open the best candidate message and read its reading pane. We use
            # _find_hint_row_and_open (scans top-5 rows for a verification-hint row) rather
            # than blindly opening row 0, guarding against a newer non-verification email
            # sitting above the Clerk email. Reading the pane — not the whole page — ensures
            # older code emails listed below can't supply a stale number.
            pane = ""
            if not code:
                pane = await _find_hint_row_and_open(page)
                code = extract_code("", pane)

            log.info(
                "webmail: poll %d — snippet=%d chars, pane=%d chars; code=%s",
                poll, len(snippet), len(pane), "FOUND" if code else "not yet",
            )
            if code:
                log.info("webmail: verification code found")
                return code

            # Check deadline BEFORE sleeping, so we don't wait an extra interval at the end.
            if loop.time() >= deadline:
                log.warning("webmail: no verification code after %.0fs — giving up", timeout_s)
                return None

            # Clerk codes often land in 'Other' — check that pivot once, early.
            if not checked_other and poll >= 2:
                checked_other = True
                switched = await _try_other_inbox(page)
                if switched:
                    # _try_other_inbox already re-gated on _wait_for_mailbox; re-read
                    # immediately without sleeping. Mark reloaded=True: a tab switch already
                    # refreshes the view, so the mid-poll reload would be redundant (and
                    # harmful — it resets the pivot back to Focused).
                    reloaded = True
                    continue

            await asyncio.sleep(poll_interval_s)

            # A single soft refresh near the halfway mark, in case OWA's live sync stalled
            # (e.g. in headless). One reload — not a per-poll thrash — then WAIT for the
            # inbox to re-render before the next read attempt. If _wait_for_mailbox fails
            # after reload, we log and return None rather than reading a blank DOM.
            if not reloaded and loop.time() > deadline - timeout_s / 2:
                reloaded = True
                try:
                    log.info("webmail: one-time refresh to pull newly-arrived mail")
                    await page.reload(wait_until="domcontentloaded")
                    inbox_ready = await _wait_for_mailbox(page)
                    if not inbox_ready:
                        log.warning(
                            "webmail: inbox did not re-render after mid-poll reload — giving up"
                        )
                        return None
                except Exception as exc:
                    log.warning("webmail: mid-poll reload failed: %s", exc)
    finally:
        try:
            await page.close()
        except Exception:
            pass
