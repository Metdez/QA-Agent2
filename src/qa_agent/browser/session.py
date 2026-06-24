import base64
from pathlib import Path

from playwright.async_api import async_playwright

_INTERACTIVE_ROLES = (
    "button", "link", "textbox", "checkbox", "radio",
    "combobox", "menuitem", "tab", "switch", "option",
)
_MAX_ELEMENTS = 80
_NAME_MAXLEN = 80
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

    def __init__(self, headless: bool, artifacts_dir: Path):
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

    async def start(self) -> None:
        self._pw = await async_playwright().start()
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
        return rows

    def resolve_ref(self, ref: str):
        """Return the Locator for a ref from the CURRENT snapshot generation, or None if stale."""
        return self.element_refs.get(ref)

    async def screenshot_b64(self) -> str:
        """Viewport JPEG (quality 70) as base64 — for the multimodal model. Does not touch disk."""
        raw = await self.page.screenshot(type="jpeg", quality=70)
        return base64.b64encode(raw).decode("ascii")

    async def stop(self) -> None:
        if self.context:
            await self.context.close()
        if self.browser:
            await self.browser.close()
        if self._pw:
            await self._pw.stop()
