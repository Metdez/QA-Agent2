import asyncio
import base64
from pathlib import Path

from playwright.async_api import async_playwright

from qa_agent.browser import steel

_INTERACTIVE_ROLES = (
    "button", "link", "textbox", "checkbox", "radio",
    "combobox", "menuitem", "tab", "switch", "option",
)
_MAX_ELEMENTS = 80
_NAME_MAXLEN = 80
# An open modal/dropdown/menu sets aria-hidden (or inert) on the rest of the page, so
# get_by_role drops the masked elements from the snapshot — they stay visible on screen
# but vanish from the ref list. We detect that an overlay is open (best-effort) so the
# snapshot tool can warn the agent, rather than letting it read the masked page as broken.
_OVERLAY_SELECTOR = (
    '[role="dialog"], [role="alertdialog"], [aria-modal="true"], '
    '[data-radix-popper-content-wrapper], [role="menu"][data-state="open"], '
    '[role="listbox"]'
)
# Approximate accessible-name algorithm (no clean Locator API exists — see spec risk #1).
_ACCNAME_JS = """el => {
  const lb = el.getAttribute('aria-labelledby');
  const lbText = lb ? (document.getElementById(lb) || {}).innerText : '';
  const t = (el.getAttribute('aria-label') || lbText || el.innerText
    || el.placeholder || el.value || el.getAttribute('name') || el.title || '');
  return t.trim().replace(/\\s+/g, ' ');
}"""


class BrowserSession:
    """Owns the Playwright lifecycle and captures console errors + failed requests."""

    def __init__(self, headless: bool, artifacts_dir: Path, settings=None):
        self.headless = headless
        self.artifacts_dir = Path(artifacts_dir)
        self.artifacts_dir.mkdir(parents=True, exist_ok=True)
        self.console_errors: list[str] = []
        self.failed_requests: list[dict] = []
        self.credentials = None  # in-memory, per-run; set by the runner. Never logged/sent to LLM.
        self.email_account = None  # in-memory email login for 2FA codes. Never logged/sent to LLM.
        self._pw = None
        self.browser = None
        self.context = None
        self.page = None
        self._shot_count = 0
        self.element_refs: dict = {}   # ref -> Playwright Locator, valid for one snapshot generation
        self._snapshot_gen = 0
        self.overlay_open = False   # set by build_snapshot: an open modal/overlay is masking the page
        self.settings = settings
        self._steel = None
        self.steel_debug_url = None

    async def start(self) -> None:
        self._pw = await async_playwright().start()
        if self.settings is not None and self.settings.use_steel:
            self._steel = await steel.create_session(
                api_key=self.settings.steel_api_key, base=self.settings.steel_api_base)
            self.steel_debug_url = self._steel.debug_url
            self.browser = await asyncio.wait_for(
                self._pw.chromium.connect_over_cdp(self._steel.connect_url),
                timeout=self.settings.steel_connect_timeout_s)
            self.context = self.browser.contexts[0] if self.browser.contexts else await self.browser.new_context()
            self.page = self.context.pages[0] if self.context.pages else await self.context.new_page()
        else:
            self.browser = await self._pw.chromium.launch(headless=self.headless)
            self.context = await self.browser.new_context()
            self.page = await self.context.new_page()
        self.page.on("console", self._on_console)
        self.page.on("response", self._on_response)

    def _on_console(self, msg) -> None:
        if msg.type in ("error", "warning"):
            self.console_errors.append(f"[{msg.type}] {msg.text}")

    def _on_response(self, response) -> None:
        if response.status >= 400:
            self.failed_requests.append({"url": response.url, "status": response.status})

    async def screenshot(self, label: str = "") -> Path:
        self._shot_count += 1
        path = self.artifacts_dir / f"step-{self._shot_count:03d}.png"
        await self.page.screenshot(path=str(path))
        return path

    async def build_snapshot(self) -> list[dict]:
        """Enumerate visible interactive elements; assign per-generation refs and store
        {ref -> Locator} on the session. Returns rows of {ref, role, name}. Each call is a
        new generation, which invalidates all prior refs."""
        self._snapshot_gen += 1
        gen = self._snapshot_gen
        self.element_refs = {}
        rows: list[dict] = []
        idx = 0
        # Best-effort: is a modal/overlay open and masking the page? Detection only — we do
        # NOT scope enumeration to it, because the a11y tree already excludes the masked
        # (aria-hidden) siblings. Scoping would wrongly hide the page for a NON-modal menu.
        self.overlay_open = False
        try:
            overlays = self.page.locator(_OVERLAY_SELECTOR)
            for i in range(await overlays.count()):
                if await overlays.nth(i).is_visible():
                    self.overlay_open = True
                    break
        except Exception:
            pass
        for role in _INTERACTIVE_ROLES:
            loc = self.page.get_by_role(role)
            try:
                count = await loc.count()
            except Exception:
                continue
            for i in range(count):
                el = loc.nth(i)
                try:
                    if not await el.is_visible():
                        continue
                    name = await el.evaluate(_ACCNAME_JS)
                except Exception:
                    continue
                ref = f"s{gen}-e{idx}"
                self.element_refs[ref] = el
                rows.append({"ref": ref, "role": role, "name": (name or "")[:_NAME_MAXLEN]})
                idx += 1
                if idx >= _MAX_ELEMENTS:
                    return rows
        # Second pass: contenteditable composers (e.g. chat inputs) — Playwright's role
        # engine does not surface a bare contenteditable as a textbox, so the role loop
        # above misses them. Skip any that already carry an explicit interactive role
        # (already captured above). Reported as "textbox" so the agent treats them as typeable.
        ce = self.page.locator("[contenteditable]:not([contenteditable='false'])")
        try:
            count = await ce.count()
        except Exception:
            count = 0
        for i in range(count):
            el = ce.nth(i)
            try:
                if not await el.is_visible():
                    continue
                explicit_role = (await el.get_attribute("role") or "").strip().lower()
                if explicit_role in _INTERACTIVE_ROLES:
                    continue
                name = await el.evaluate(_ACCNAME_JS)
            except Exception:
                continue
            ref = f"s{gen}-e{idx}"
            self.element_refs[ref] = el
            rows.append({"ref": ref, "role": "textbox", "name": (name or "")[:_NAME_MAXLEN]})
            idx += 1
            if idx >= _MAX_ELEMENTS:
                return rows
        return rows

    def resolve_ref(self, ref: str):
        """Return the Locator for a ref from the CURRENT snapshot generation, or None if stale."""
        return self.element_refs.get(ref)

    async def screenshot_b64(self) -> str:
        """Viewport JPEG (quality 70) as base64 — for the multimodal model. Does not touch disk."""
        raw = await self.page.screenshot(type="jpeg", quality=70)
        return base64.b64encode(raw).decode("ascii")

    async def stop(self) -> None:
        if self._steel is not None and self.settings is not None:
            await steel.release_session(
                self._steel.id, api_key=self.settings.steel_api_key, base=self.settings.steel_api_base)
        elif self.context:
            await self.context.close()
            if self.browser:
                await self.browser.close()
        if self._pw:
            await self._pw.stop()
