---
name: steel-player-is-live-not-recording
description: Steel's debug_url /player is a LIVE viewer, dead after the session ends; the report records via screenshot-poll + bundled-ffmpeg webm instead
type: gotcha
updated: 2026-06-25
---

# Steel `/player` is a live viewer, not a recording

Steel Cloud's `debug_url` (`https://api.steel.dev/v1/sessions/{id}/player`) is the
**live WebSocket viewer** — the same URL that powers the in-run live iframe. It is
**not** a post-run recording:

- Verified against the live API: `sessions.create()` has **no record flag**, and a
  driven session's `event_count` stays **0**. The player page loads (HTTP 200 with a
  browser User-Agent — it 403s a plain `urllib` GET, just UA gating) but streams
  nothing once the browser is gone.
- So embedding `…/player?interactive=false` in the report (PR #3's design) showed a
  blank box. The design doc itself admits "a replayed viewer URL is dead after the
  session ends" — yet the report embedded that same dead URL. Root-caused 2026-06-25.
- `sessionViewerUrl` (`https://app.steel.dev/sessions/{id}`) is the dashboard replay
  but requires a Steel login → not anonymously embeddable.

## How recording actually works now

`recording.py`: an `RrwebRecorder` injects the **vendored rrweb recorder** (`server/
static/vendor/rrweb.min.js`) into the page and streams DOM events to Python via a page
binding; `report/html.py` replays them with the **vendored rrweb-player**. This is the
ONLY smooth option over Steel — screenshot-poll is ~1fps, CDP `Page.startScreencast` is
throttled to ~0.2fps over Steel, Steel's own `sessions.events` is empty for raw-CDP
sessions, and Playwright `record_video` can't attach to a CDP-connected browser. (An
earlier webm/ffmpeg screenshot recorder was replaced — too choppy at ~1fps.)

Non-obvious bits that took a 3-agent review to get right:
- **Inject on the already-open doc, not just `add_init_script`.** `add_init_script` only
  fires on *future* navigations; a post-login SPA that mutates in place would record
  nothing. So also `page.add_script_tag(content=rrweb+bootstrap)` on the live page.
- **Set the recorder live BEFORE injecting.** rrweb emits Meta + FullSnapshot
  *synchronously* when `record()` runs — flip `_attached=True` before `add_script_tag`
  or the initial snapshot (the whole recording for a static page) is dropped.
- **Page-scoped, never context-scoped.** The binding callback drops any event whose
  `source["page"]` isn't `session.page`, so the 2FA webmail tab (a second page in the
  same context) is **never** recorded. Verified end-to-end on Steel.
- `maskAllInputs:true` (no typed creds/PII in the stream), `checkoutEveryNms:10000`
  (restart point across nav gaps), `sampling` (bounded volume), `_MAX_EVENTS` cap
  (single-worker RAM), binding named `__rrweb_qa_push` (avoid Steel script collisions).
- Events are `recording.rrweb.json` (`.json` → already published + already in the bucket
  MIME allowlist → **no migration, no ffmpeg, no Dockerfile change**). The player JS/CSS
  are served from the shared `/static/vendor/` mount (not inlined per report).
- Best-effort: start/inject/dump failures or zero events → report omits the player.
- `steel_session_id` is still persisted for `sweep_orphans`, unrelated to the recording.

Open follow-ups (flagged by the security review, not yet built): a TTL on recordings and
a bearer-token gate before serving customer DOM — see [[public-url-open]].

Related: [[no-multi-worker]] (live state), [[ephemeral-fs]] (.runs wiped on redeploy),
[[login-deterministic]] (why recording starts post-login).
