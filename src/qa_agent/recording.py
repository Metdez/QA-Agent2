"""Run recording via rrweb DOM capture.

Records the app-under-test page as an rrweb event stream — the session-replay standard
(Sentry/LogRocket, and Steel itself, use rrweb). It's the only smooth option that works
over Steel's CDP connection: screenshot-poll is ~1fps, CDP screencast is throttled to
~0.2fps over Steel, Steel's own recording is empty for raw-CDP sessions, and Playwright
`record_video` can't attach to a CDP-connected browser. See
[[steel-player-is-live-not-recording]]. The vendored rrweb recorder is injected into the
page; events stream to Python via a page binding and dump to recording.rrweb.json, which
report/html.py replays with the vendored rrweb-player.

Scope & safety:
- Bound to `session.page` ONLY — events from any other page (e.g. the 2FA webmail tab) are
  dropped, so the recorder never captures the operator's inbox.
- `maskAllInputs`: typed values (passwords, PII) are never stored; rendered page text is kept.
- Best-effort: any failure leaves the run untouched and the report omits the player.
"""
import json
from pathlib import Path

from qa_agent.obs import get_logger

log = get_logger(__name__)

RECORDING_NAME = "recording.rrweb.json"
_VENDOR = Path(__file__).parent / "server" / "static" / "vendor"
# Loaded once at import — injected verbatim into each document before the bootstrap runs.
_RRWEB_JS = (_VENDOR / "rrweb.min.js").read_text(encoding="utf-8")

# Starts rrweb once per document (guarded), pushing events to the page-scoped binding.
# maskAllInputs -> credentials/PII never recorded; checkoutEveryNms -> a valid restart point
# every 10s so the player survives navigation gaps; sampling -> bounded event volume.
_BOOTSTRAP = """
(function(){
  if (!window.rrweb || window.__rrwebQaStarted) return;
  window.__rrwebQaStarted = true;
  rrweb.record({
    emit: function(e){ try { window.__rrweb_qa_push(e); } catch (_) {} },
    maskAllInputs: true,
    recordCanvas: false,
    inlineImages: false,
    inlineStylesheet: true,
    checkoutEveryNms: 10000,
    sampling: { mousemove: 100, scroll: 150, input: 'last' }
  });
})();
"""

_MAX_EVENTS = 20000  # ponytail: hard ceiling so a long/heavy run can't blow single-worker RAM


class RrwebRecorder:
    """Inject rrweb into `session.page`, collect its DOM events (page-scoped), dump to JSON.
    Every method is best-effort — failures are logged and never propagated into the run."""

    def __init__(self, session):
        self.session = session
        self.events: list = []
        self.truncated = False
        self._attached = False

    def _push(self, source: dict, event) -> None:
        """Binding callback. Drop events from any page that isn't the app-under-test page
        (the 2FA webmail tab and any agent-opened tab are never recorded)."""
        if not self._attached:
            return
        if source.get("page") is not self.session.page:
            return
        if len(self.events) >= _MAX_EVENTS:
            self.truncated = True
            return
        self.events.append(event)

    async def start(self) -> None:
        try:
            page = self.session.page
            ctx = page.context
            await ctx.expose_binding("__rrweb_qa_push", self._push)
            # Collect from the first event: rrweb emits Meta + FullSnapshot *synchronously* when
            # record() runs below, so _attached must be live before we inject or the initial
            # snapshot (the whole recording, for a page with no later mutations) is dropped.
            self._attached = True
            # Future documents (navigations) auto-start rrweb at document_start…
            await ctx.add_init_script(_RRWEB_JS + _BOOTSTRAP)
            # …and the already-open post-login document needs a one-shot manual start
            # (add_init_script only fires on documents created AFTER it is registered).
            await page.add_script_tag(content=_RRWEB_JS + _BOOTSTRAP)
        except Exception as exc:
            log.warning("rrweb: start failed (recording disabled for this run): %s", exc)

    async def stop(self) -> int:
        """Stop collecting and return the event count. Call before the session closes."""
        self._attached = False
        if self.truncated:
            log.info("rrweb: event buffer hit the %d cap — recording truncated", _MAX_EVENTS)
        return len(self.events)

    def dump(self, path: Path) -> Path | None:
        """Write the collected events to JSON. Returns the path, or None if nothing usable."""
        if not self.events:
            return None
        try:
            path.write_text(json.dumps(self.events, default=str), encoding="utf-8")
            return path
        except Exception as exc:
            log.warning("rrweb: dump failed: %s", exc)
            return None
