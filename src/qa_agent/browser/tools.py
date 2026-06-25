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

# Only HTTP 5xx (server errors) are actionable. Every 4xx — missing resources, prefetch
# 404s, auth chatter — is benign framework noise, never a product defect. Console output is
# not surfaced to the agent at all (there is no get_console_errors tool).


def _is_benign_req(r: dict) -> bool:
    """Benign = anything that is not a 5xx server error. A 4xx (missing asset, prefetch,
    auth) is framework noise; a real 4xx that breaks a feature surfaces via the broken UI."""
    return r["status"] < 500


def split_failed_requests(items: list[dict]) -> tuple[list[dict], list[dict]]:
    """Partition failed requests into (actionable 5xx, benign 4xx) — never drops, only labels."""
    benign = [r for r in items if _is_benign_req(r)]
    real = [r for r in items if not _is_benign_req(r)]
    return real, benign


def _image_block(b64: str) -> dict:
    return {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}}


# A remote browser (Steel cloud) session can drop mid-run — idle/session timeout, or the app
# navigating in a way that tears down the page. Playwright then raises "Target page, context or
# browser has been closed" on the NEXT page call. Unguarded, that exception escapes the tool and
# aborts the whole graph, so the agent never takes its closing turn — and the run saves an empty
# QAReport skeleton (the "report is just empty" bug). Convert it to a tool result that tells the
# agent to finalize from what it already observed.
_SESSION_ENDED = (
    "BROWSER SESSION ENDED: the page/context/browser closed mid-run (e.g. a remote-session "
    "timeout). You can no longer perceive or act on the page — do NOT retry browser tools. "
    "Produce your final QAReport NOW from what you have already observed: give verdicts for the "
    "flows you completed and list any flow you had not reached yet as a coverage gap."
)


def _is_closed_page(e: Exception) -> bool:
    return "has been closed" in str(e).lower()


def make_browser_tools(
    session: BrowserSession, settings: Settings, gate_risky_clicks: bool = False
) -> list:
    """Return DeepAgents-compatible tools bound to one BrowserSession.

    `gate_risky_clicks` must be True ONLY when the caller has actually installed the
    human-approval gate (interrupt_on) for the `click` tool — it tells `click` not to
    hard-block destructive/outbound clicks because they are gated upstream. It defaults
    to False (fail-closed): any caller that does not prove the gate is installed gets the
    original hard block, so the bypass can never be on without the gate."""

    async def navigate(url: str) -> str:
        """Navigate the browser to an absolute URL."""
        try:
            resp = await session.page.goto(url, wait_until="domcontentloaded")
        except Exception as e:
            if _is_closed_page(e):
                return _SESSION_ENDED
            raise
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
        try:
            rows = await session.build_snapshot()
            lines = [f'[{r["ref"]}] {r["role"]} "{r["name"]}"' for r in rows]
            title = await session.page.title()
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
                f"Failed requests so far: {fails}\n"
                f"Interactive elements ({len(rows)}):"
            )
            body = "\n".join(lines) if lines else "(no interactive elements found)"
            b64 = await session.screenshot_b64()
        except Exception as e:
            if _is_closed_page(e):
                return [{"type": "text", "text": _SESSION_ENDED}]
            raise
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
        # Fail-closed: only skip the hard block when the human-approval gate is proven
        # installed (gate_risky_clicks). The gate's middleware short-circuits rejected
        # clicks before this tool runs, so a destructive click reaches here only when a
        # human approved it (or it was classified safe). Without the gate, hard-block.
        if not gate_risky_clicks and not is_allowed(action_type, settings):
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
        try:
            path = await session.screenshot(label)  # disk PNG for live view / evidence path
            b64 = await session.screenshot_b64()
        except Exception as e:
            if _is_closed_page(e):
                return [{"type": "text", "text": _SESSION_ENDED}]
            raise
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
        try:
            await session.page.keyboard.press("Escape")
            await session.build_snapshot()  # cheap re-check; refreshes session.overlay_open
            if session.overlay_open:
                try:
                    await session.page.mouse.click(5, 5)  # click-outside fallback at a top corner
                except Exception:
                    pass
        except Exception as e:
            if _is_closed_page(e):
                return _SESSION_ENDED
            raise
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
        try:
            rows = await session.build_snapshot()
            after = len(rows)
            settled = "stable" if after == before else f"still changing ({before}→{after} elements)"
            fails = len(session.failed_requests)
            url = session.page.url
        except Exception as e:
            if _is_closed_page(e):
                return _SESSION_ENDED
            raise
        return (f"waited {s}s ({reason}) · {settled} · URL: {url} · "
                f"failed req: {fails}. Call `snapshot` for the full view, "
                "and `get_failed_requests` to check for a real (5xx) error.")

    async def get_failed_requests() -> str:
        """Return network requests with HTTP >= 400, split into ACTIONABLE (HTTP 5xx server
        errors) and KNOWN-BENIGN (every 4xx — missing resources, prefetch 404s, auth chatter).
        Only ACTIONABLE 5xx entries may be a defect; treat 4xx as absent."""
        real, benign = split_failed_requests(session.failed_requests)
        if not real and not benign:
            return "(none)"
        out = "ACTIONABLE:\n" + ("\n".join(f"{r['status']} {r['url']}" for r in real) or "(none)")
        if benign:
            out += f"\nKNOWN-BENIGN (NOT defects, ignore): {len(benign)} 4xx suppressed"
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
        StructuredTool.from_function(coroutine=get_failed_requests, name="get_failed_requests"),
    ]
