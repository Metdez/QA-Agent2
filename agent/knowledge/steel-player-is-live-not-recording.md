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

`recording.py`: a `FrameRecorder` screenshot-polls `session.page` (the same call the
`/live` MJPEG view uses — works over CDP, unlike Playwright `record_video`, which
can't attach to Steel's pre-existing CDP context). Frames → `run_dir/frames/`, then
`encode_webm()` pipes them through **Playwright's bundled ffmpeg** (`-f image2pipe
-c:v mjpeg … -c:v libvpx` → webm). The bundled ffmpeg is the trick: no system
dependency, present wherever `playwright install` ran (local + Railway image). It has
no `rawvideo`/`mjpeg` demuxer and no pipe-via-`-`/`fd:`, only `image2pipe` + `pipe:0`
+ libvpx — hence the exact flags.

- Recording starts **after** login/2FA resolves (never captures credentials).
- Everything is best-effort: no frames / no ffmpeg / encode fail → report omits the
  `<video>`, run is unaffected.
- `report/html.py:render_html(recording_name=…)` embeds `<video src="/artifact?run_id=
  …&name=recording.webm">` only when the file exists (org-gated URL; standalone
  download omits it). `steel_session_id` is still persisted — it's used by
  `sweep_orphans`, unrelated to the recording.
- `video/webm` must be in the `qa-artifacts` bucket MIME allowlist (migration
  `20260625130000_qa_artifacts_allow_webm.sql`).

Related: [[no-multi-worker]] (live state), [[ephemeral-fs]] (frames + .runs wiped on
redeploy).
