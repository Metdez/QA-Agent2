import asyncio

from langchain_core.tools import StructuredTool

from qa_agent.browser.auth_flow import complete_login
from qa_agent.browser.session import BrowserSession
from qa_agent.config import Settings
from qa_agent.guardrails import classify_action, is_allowed
from qa_agent.secrets import redact

# How long the agent may pause for a slow/streaming async result.
_WAIT_CAP_S = 30      # per wait() call
_WAIT_BUDGET_S = 180  # hard per-run ceiling across all wait() calls (wedge backstop)

# Known-benign noise: framework / 3rd-party chatter that is NOT a product defect.
# Substring match, lower-cased. Keep these lists tiny and exact — a bare vendor name
# (e.g. "clerk") would swallow real auth errors, so we match the specific notices only.
_BENIGN_REQ = ("_rsc=",)  # Next.js RSC prefetch 404s carry ?_rsc= in the URL
_BENIGN_CONSOLE = (
    "development keys",          # "You are using Clerk's development keys"
    "structural css",            # Clerk structural-CSS warning ("...detected" / "missing...")
    "content security policy",   # CSP info notices
    "script-src",                # CSP "script-src not explicitly set"
    "default-src",               # CSP default-src fallback notice
)


def _is_benign_req(r: dict) -> bool:
    """A failed request is benign only if it is NOT a 5xx and its URL matches the allowlist.
    A 5xx is always actionable, even on an RSC-prefetch URL (server error on a prefetch)."""
    if r["status"] >= 500:
        return False
    return any(n in r["url"].lower() for n in _BENIGN_REQ)


def _is_benign_console(line: str) -> bool:
    return any(n in line.lower() for n in _BENIGN_CONSOLE)


def split_failed_requests(items: list[dict]) -> tuple[list[dict], list[dict]]:
    """Partition failed requests into (actionable, benign) — never drops, only labels."""
    benign = [r for r in items if _is_benign_req(r)]
    real = [r for r in items if not _is_benign_req(r)]
    return real, benign


def split_console(items: list[str]) -> tuple[list[str], list[str]]:
    """Partition console errors/warnings into (actionable, benign)."""
    benign = [c for c in items if _is_benign_console(c)]
    real = [c for c in items if not _is_benign_console(c)]
    return real, benign


def _image_block(b64: str) -> dict:
    return {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}}


def make_browser_tools(session: BrowserSession, settings: Settings) -> list:
    """Return DeepAgents-compatible tools bound to one BrowserSession."""

    async def navigate(url: str) -> str:
        """Navigate the browser to an absolute URL."""
        resp = await session.page.goto(url, wait_until="domcontentloaded")
        status = resp.status if resp else "unknown"
        return f"navigated to {url} (http {status})"

    async def login() -> str:
        """Authenticate the current sign-in page — credentials AND any emailed 2FA code.

        Call this ONCE the moment you recognize a login / sign-in screen (email + password
        fields, a "Sign in"/"Continue" button, "Welcome back", or a "Check your email" /
        verification-code step). It runs the entire login flow deterministically: it submits
        the operator's credentials and, if the app emails a one-time code, it opens a separate
        webmail tab, signs in, reads the freshest code, and enters it — then returns.

        You never see or type the password or the verification code. Do NOT call this more
        than once, do NOT click "Resend", and do NOT refresh — that sends new codes and breaks
        the flow. After it returns "login complete", navigate back to the feature URL and
        continue. If it returns a "coverage gap (Blocked)" message, record login/2FA as Blocked
        and report only what is observable pre-auth; do not retry or improvise a code.
        """
        return redact(await complete_login(session, settings), session.credentials)

    async def snapshot() -> list:
        """Perceive the page: returns the list of interactive elements (each with a ref id,
        role, and accessible name) PLUS a screenshot image. Call this before acting, and again
        after any action that changes the page. Address elements in click/type_text/read_text
        by their ref — never a CSS selector."""
        rows = await session.build_snapshot()
        lines = [f'[{r["ref"]}] {r["role"]} "{r["name"]}"' for r in rows]
        title = await session.page.title()
        errs = len(session.console_errors)
        fails = len(session.failed_requests)
        overlay_note = ""
        if session.overlay_open:
            overlay_note = (
                "⚠ An overlay (modal/dropdown/menu) is OPEN. The list below contains ONLY its "
                "elements; the rest of the page is inert behind it. If a control you expect is "
                "missing here but VISIBLE in the screenshot, it is masked by this overlay — it is "
                "NOT missing from the product. Interact with the overlay, or call "
                "`dismiss_overlay` (or `press_key` with 'Escape') to close it, then `snapshot` again.\n"
            )
        header = (
            overlay_note
            + f"URL: {session.page.url}\nTitle: {title}\n"
            f"Console errors so far: {errs} · Failed requests so far: {fails}\n"
            f"Interactive elements ({len(rows)}):"
        )
        body = "\n".join(lines) if lines else "(no interactive elements found)"
        b64 = await session.screenshot_b64()
        return [{"type": "text", "text": header + "\n" + body}, _image_block(b64)]

    _STALE = ("re-observe: that ref is from an old snapshot or does not exist. "
              "Call `snapshot` again and use a current ref.")

    async def click(ref: str, description: str = "") -> str:
        """Click the element addressed by `ref` (from the latest snapshot). `description` is the
        human-visible intent, used only for the non-destructive guardrail."""
        locator = session.resolve_ref(ref)
        if locator is None:
            return _STALE
        action_type = classify_action(description)
        if not is_allowed(action_type, settings):
            return f"BLOCKED ({action_type}): '{description}' is non-destructive-policy protected. Skipped."
        try:
            await locator.click()
        except Exception as e:
            return f"could not click {ref} ({type(e).__name__}): re-snapshot and retry once, or record as a finding."
        return f"clicked {ref} ('{description}')"

    async def type_text(ref: str, text: str) -> str:
        """Type `text` into the element addressed by `ref` (from the latest snapshot)."""
        locator = session.resolve_ref(ref)
        if locator is None:
            return _STALE
        try:
            await locator.fill(text)
        except Exception as e:
            return (f"could not type into {ref} ({type(e).__name__}): it may not be a text input "
                    "— re-snapshot and pick an element with role 'textbox'.")
        return f"typed into {ref}"

    async def read_text(ref: str) -> str:
        """Return the inner text of the element addressed by `ref` (from the latest snapshot)."""
        locator = session.resolve_ref(ref)
        if locator is None:
            return _STALE
        try:
            return await locator.inner_text()
        except Exception as e:
            return f"could not read {ref} ({type(e).__name__}): re-snapshot and try a different element."

    async def screenshot(label: str = "") -> list:
        """Capture a screenshot. Writes a PNG to disk (for the live view) AND returns the image
        to you so you can judge visual correctness. Use as evidence for Pass/Fail verdicts."""
        path = await session.screenshot(label)  # disk PNG for live view / evidence path
        b64 = await session.screenshot_b64()
        return [{"type": "text", "text": f"screenshot saved {path}"}, _image_block(b64)]

    async def press_key(key: str) -> str:
        """Press a keyboard key on the page (e.g. 'Escape' to close a modal/dropdown, 'Enter'
        to submit, 'Tab' to move focus). Use 'Escape' when a snapshot says an overlay is open
        and you want to dismiss it. Re-`snapshot` after to see the result."""
        try:
            await session.page.keyboard.press(key)
        except Exception as e:
            return f"could not press {key} ({type(e).__name__})"
        return f"pressed {key} — re-snapshot to see the result"

    async def dismiss_overlay() -> str:
        """Close any open modal, dropdown, popover, or menu. Tries Escape, then a click on the
        top-left page corner outside the overlay. Use when a snapshot warns an overlay is open
        and none of its elements let you proceed (e.g. you selected files in a picker and now
        need the chat input behind it). Re-`snapshot` after."""
        await session.page.keyboard.press("Escape")
        await session.build_snapshot()  # cheap re-check; refreshes session.overlay_open
        if session.overlay_open:
            try:
                await session.page.mouse.click(5, 5)  # click-outside fallback at a top corner
            except Exception:
                pass
        return "attempted to dismiss overlay (Escape, then click-outside) — re-snapshot to confirm"

    async def wait(seconds: int, reason: str) -> str:
        """Pause to let a SLOW or STREAMING async result settle (e.g. a chat answer that
        streams over many seconds), then report whether the page is still changing.

        Use this instead of treating a still-loading result as a failure. After it returns,
        re-`snapshot` for detail; if it says 'still changing', call `wait` again. `reason` is
        the human-visible justification for the pause. A single call waits up to 30s; the
        whole run shares a 180s wait budget."""
        spent = getattr(session, "_wait_spent", 0)
        if spent >= _WAIT_BUDGET_S:
            return ("wait budget exhausted (180s total) — snapshot and assess now; "
                    "a still-loading result with no error is at most Blocked, never Fail.")
        before = len(session.element_refs)
        s = max(0, min(int(seconds), _WAIT_CAP_S))
        await asyncio.sleep(s)
        session._wait_spent = spent + s
        rows = await session.build_snapshot()
        after = len(rows)
        settled = "stable" if after == before else f"still changing ({before}→{after} elements)"
        errs, fails = len(session.console_errors), len(session.failed_requests)
        return (f"waited {s}s ({reason}) · {settled} · URL: {session.page.url} · "
                f"console: {errs} · failed req: {fails}. Call `snapshot` for the full view, "
                "and `get_failed_requests`/`get_console_errors` to check for a real error.")

    async def get_console_errors() -> str:
        """Return captured console errors/warnings, split into ACTIONABLE and KNOWN-BENIGN
        (Clerk dev-key / structural-CSS / CSP notices). Only ACTIONABLE entries may be a defect."""
        real, benign = split_console(session.console_errors)
        if not real and not benign:
            return "(none)"
        out = "ACTIONABLE:\n" + ("\n".join(real) or "(none)")
        if benign:
            out += f"\nKNOWN-BENIGN (NOT defects, ignore): {len(benign)} suppressed (Clerk/CSP/etc.)"
        return out

    async def get_failed_requests() -> str:
        """Return network requests with HTTP >= 400, split into ACTIONABLE (real 5xx / feature
        4xx) and KNOWN-BENIGN (Next.js RSC prefetch 404s, url contains `_rsc`). Only ACTIONABLE
        entries may be a defect; any 5xx is always ACTIONABLE."""
        real, benign = split_failed_requests(session.failed_requests)
        if not real and not benign:
            return "(none)"
        out = "ACTIONABLE:\n" + ("\n".join(f"{r['status']} {r['url']}" for r in real) or "(none)")
        if benign:
            out += f"\nKNOWN-BENIGN (NOT defects, ignore): {len(benign)} RSC-prefetch/4xx suppressed"
        return out

    return [
        StructuredTool.from_function(coroutine=navigate, name="navigate"),
        StructuredTool.from_function(coroutine=snapshot, name="snapshot"),
        StructuredTool.from_function(coroutine=login, name="login"),
        StructuredTool.from_function(coroutine=click, name="click"),
        StructuredTool.from_function(coroutine=type_text, name="type_text"),
        StructuredTool.from_function(coroutine=read_text, name="read_text"),
        StructuredTool.from_function(coroutine=press_key, name="press_key"),
        StructuredTool.from_function(coroutine=dismiss_overlay, name="dismiss_overlay"),
        StructuredTool.from_function(coroutine=wait, name="wait"),
        StructuredTool.from_function(coroutine=screenshot, name="screenshot"),
        StructuredTool.from_function(coroutine=get_console_errors, name="get_console_errors"),
        StructuredTool.from_function(coroutine=get_failed_requests, name="get_failed_requests"),
    ]
