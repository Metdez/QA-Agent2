# Steel Cloud: smooth live view + session recording

**Date:** 2026-06-24
**Status:** Draft v4 (transport finalized: **Steel Cloud**) — for user review
**Decision (final):** Use **Steel Cloud's API** as the remote browser. The app connects via Playwright `connect_over_cdp()` to a Steel-hosted session, embeds Steel's **native 25 fps WebRTC session viewer** for the live view, and fetches Steel's **native MP4 recording** to embed in the report.

> **⚠️ AS-BUILT CORRECTION (post-implementation, supersedes the MP4/Storage-TTL text below).** Live-API verification (see plan Task 1) showed `steel-sdk` exposes recording as the **unauthenticated `debug_url` player** (`https://api.steel.dev/v1/sessions/{id}/player`), not a downloadable MP4. The shipped design therefore **stores no recording blob in our bucket** — the report embeds `…/player?interactive=false` (watch-only), reconstructed from the persisted `steel_session_id`. Consequences: **no `video/mp4` artifact, no `/artifact` recording route, and no local Storage-TTL job are needed** (retention is governed by Steel's own session retention). The `qa-artifacts` MIME change and the recording-TTL task below are **N/A**. Connect URL is built as `wss://connect.steel.dev?apiKey=…&sessionId=…`. Implemented in PR #3.

> **Why Steel Cloud, not self-hosted:** the open-source `steel-browser` build does **not** yet ship WebRTC streaming or MP4 recording (Cloud-first; "coming soon" to self-host, no date). Smooth video is the #1 requirement and only Steel Cloud delivers it today (25 fps). The accepted cost: the app's test credentials transit Steel's cloud — fine for internal testing of our own apps. This supersedes the earlier self-hosted design (v1–v3); all the self-hosting machinery (2nd Railway service, app-owned screencast pipeline, ffmpeg, Xvfb, self-hosted orphan reap) is **dropped**.

---

## What this is (and isn't)

**Goals**
- **Live view:** embed Steel's 25 fps WebRTC session viewer in the webapp during a run.
- **Recording:** fetch Steel's MP4 at run end, persist as an artifact, embed in the report.
- Keep the app a **single Railway service** — Steel hosts the browser.

**Non-goals**
- 60 fps (Steel Cloud tops out at 25; 60 would need a custom WebRTC pipeline — out of scope).
- Self-hosting / keeping creds off all third parties (explicitly traded away for smooth video).
- Multi-tenant auth, horizontal scale (unchanged from today).

---

## Architecture

```
┌─ Railway (unchanged: one service) ─┐         ┌─ Steel Cloud ─────────────┐
│  QA-Licom-Agent                    │  HTTPS  │  POST /v1/sessions        │
│   ├ runner.run_qa ─────────────────┼────────►│   → {id, connectUrl,      │
│   ├ browser/steel.py (NEW client)  │         │      viewerUrl, ...}      │
│   ├ session.py: connect_over_cdp ──┼──CDP────►│  headful Chrome           │
│   └ report: <video> from MP4       │◄─MP4────┤  WebRTC viewer + MP4 rec  │
│                                    │         └───────────────────────────┘
│  user browser ──iframe (org-gated)─┼──► Steel WebRTC viewer (25 fps)
└────────────────────────────────────┘
```

No new infra on our side. Steel runs the browser, the viewer, and the recorder.

### New module: `browser/steel.py`
Thin HTTPS client for the Steel Cloud API (one file, mirrors `store/` seam style):
- `create_session() -> SteelSession{id, connect_url, viewer_url}` (POST `/v1/sessions` with `STEEL_API_KEY`)
- `release_session(id)` (end the session)
- `get_recording(id) -> bytes` (fetch the MP4)

> **VERIFY V1 (early in build, against the live API):** exact Steel Cloud API surface — session-create response fields (the CDP `connect_url`/`websocketUrl`, the `viewer_url`), recording retrieval endpoint + whether recording is automatic or **start/stop-controllable** (decides the login-exclusion below), and session idle-TTL semantics. Don't assume field names; confirm against Steel's API docs.

### `session.py` — remote branch, env-gated
`BrowserSession.start()` ([session.py:51](../../src/qa_agent/browser/session.py)) branches on `Settings.use_steel`:
```python
if settings.use_steel:
    self._steel = await steel.create_session()
    self.browser = await asyncio.wait_for(
        self._pw.chromium.connect_over_cdp(self._steel.connect_url),
        timeout=settings.steel_connect_timeout_s)
    self.context = self.browser.contexts[0] if self.browser.contexts else await self.browser.new_context()
    self.page = self.context.pages[0] if self.context.pages else await self.context.new_page()
else:
    self.browser = await self._pw.chromium.launch(headless=self.headless)   # unchanged: tests + local
    self.context = await self.browser.new_context()
    self.page = await self.context.new_page()
self.page.on("console", self._on_console)
self.page.on("response", self._on_response)
```
`stop()` ([session.py:151](../../src/qa_agent/browser/session.py)): local → `context.close()`+`browser.close()` (today); Steel → `await steel.release_session(self._steel.id)`.

> **Divergence note:** prod runs the agent over CDP to a Steel-hosted Chrome; tests run local Chromium. Mitigate with the test-plan parity check (below). Same caveat as before, smaller surface now (no app-owned pipeline to diverge).

---

## Live view — embed Steel's WebRTC viewer (org-gated)

Steel Cloud serves a per-session **WebRTC viewer** (25 fps, headful — captures native dialogs/dropdowns/PDF). We embed it; we do **not** rebuild streaming.

- After `session.start()` returns (so `viewer_url` exists — **not** on `run_started`, which fires before the browser boots), emit a `live_view` SSE event carrying the viewer URL.
- Frontend ([static/index.html](../../src/qa_agent/server/static/index.html)) shows `<iframe src={viewer_url} sandbox="allow-scripts allow-same-origin">` while the run is live; hides it on `run_finished` (a replayed viewer URL is dead after the session ends).
- **Org-gating:** only emit `viewer_url` to the run's owning org (the SSE stream is already org-scoped). The URL is a Steel session-scoped capability; don't surface it outside the authorized stream. (Creds-through-Steel is already accepted, so the residual exposure here is the live view itself, gated by the existing org check.)
- `<iframe>` is cross-origin to Steel — fine (we don't script into it). No CSP today; if one is added later, include `frame-src <steel-domain>`. If Steel's viewer is `https` (it is), no mixed-content issue.

The existing 4-FPS `/live` MJPEG endpoint becomes redundant for Steel runs (Steel's viewer replaces it). Keep `/live` for the local path; for Steel runs the iframe is the live view.

---

## Recording — Steel's native MP4

- **Source:** Steel records the session as **MP4** natively (no app-side capture/encode, no ffmpeg).
- **Exclude the login/2FA window (the one real handling item):** Steel's headful recording captures the whole session, including the deterministic login + the webmail 2FA tab. **VERIFY V1:** if Steel supports **start/stop recording mid-session**, start recording *after* `complete_login()` returns ([runner.py:_login](../../src/qa_agent/runner.py)). If it can't, the recording inherently includes login → serve it only via the org-guarded `/artifact` and set a Storage **TTL** (treat as sensitive). Decide at review which, contingent on V1.
- **Fetch + persist:** in `runner.py`'s `finally`, bounded + isolated so a slow fetch never hangs teardown / `dispatcher.join()`:
  ```python
  try:
      data = await asyncio.wait_for(steel.get_recording(sid), timeout=settings.steel_recording_timeout_s)
      await store.save_artifact(org_id, run_id, "recording.mp4", data, "video/mp4")
  except Exception as exc:
      log.warning("run %s: steel recording fetch failed: %s", run_id[:8], exc)
  finally:
      await steel.release_session(sid)   # release even if fetch failed
  ```
- **MIME (both ends):** hardcode `.mp4 -> video/mp4` in `runner.py`'s `_CONTENT_TYPES` **and** in the `/artifact` response ([app.py:257](../../src/qa_agent/server/app.py) uses OS-dependent `mimetypes.guess_type` — the serving header is what the `<video>` tag sees). Add `video/mp4` to the `qa-artifacts` bucket MIME allowlist.
- **Embed:** `report/html.py` renders `<video controls src=/artifact?run_id=&name=recording.mp4>` **only if the artifact exists** (check at render time — never a `<video>` at a 404); else omit (match "missing screenshot degrades to text"). Skip the `<video>` in the standalone `/report/{id}/download` variant (it would only load for an org-authorized session).

---

## Runner wiring (correctness fixes carried over from review)

1. **`session.start()` INSIDE the run's `try`** ([runner.py:256](../../src/qa_agent/runner.py) is currently before the `try` at :260). `connect_over_cdp` can raise (Steel unreachable / bad key); inside the `try` it surfaces on the existing `{type:"error"}` path and teardown runs. **Fail fast** — no silent fallback to local.
2. **Emit `live_view` AFTER `session.start()`**, and start the MP4 recording (if controllable) **after `_login()`**.
3. **Persist `steel_session_id` on the run record** so a redeploy can release a dangling Steel session on boot (migration: `ALTER TABLE runs ADD COLUMN steel_session_id TEXT NULL;`). `sweep_orphans()` best-effort `steel.release_session()` for swept runs (swallow 404); Steel's own idle-TTL is the backstop.

---

## Security (creds-through-Steel accepted; residuals)

- **Steel API key** in Railway env (not `.env`); add `STEEL_API_KEY` + the `connect_url`/`viewer_url` to `secrets.redact()` so they don't leak into error events / `events.jsonl`.
- **Live viewer URL** emitted only to the owning org; not persisted as a raw capability in `events.jsonl` (emit a value the server resolves, or accept the session-scoped unguessable URL — decide at review).
- **Recording** is sensitive (authenticated session, possibly login/2FA) → org-guarded `/artifact` only + Storage **TTL** (in scope here).
- **SSRF:** navigation now happens in Steel's cloud; `net_guard`'s app-side host check is a courtesy only. Steel is responsible for its own egress.

---

## Config (new `Settings` fields)

| Var | Purpose | Default |
|---|---|---|
| `QA_USE_STEEL` | gate the Steel Cloud path | `false` (local) |
| `STEEL_API_KEY` | Steel Cloud API key | — |
| `STEEL_API_BASE` | Steel Cloud API base URL | Steel default |
| `STEEL_CONNECT_TIMEOUT_S` | cap `connect_over_cdp` | `10` |
| `STEEL_RECORDING_TIMEOUT_S` | cap recording fetch in `finally` | `15` |

Tests/local dev leave `QA_USE_STEEL=false` → today's local path, untouched.

---

## Deployment (Railway — minimal change)

- **No second service.** Same single-worker app. Just set the `STEEL_*` env vars and flip `QA_USE_STEEL=true`.
- **Cost:** Steel Cloud bills per session / browser-time — note it; cap with the existing dispatcher concurrency.
- **Migration before code:** `supabase db push` the `steel_session_id` column before deploying code that writes it.
- **Bucket:** add `video/mp4` to the `qa-artifacts` MIME allowlist; add the recording-TTL cleanup job.
- **Rollback:** Steel down → fail-fast (new runs error). Recover by `QA_USE_STEEL=false` + redeploy (back to local Chromium); clean any `running` rows with a `steel_session_id` (`UPDATE runs SET status='error' ...`).

### Ordered runbook
1. **VERIFY V1** against the live Steel API (session fields, recording control, viewer URL).
2. Migration `steel_session_id`; `supabase db push` (wait for success).
3. Add `video/mp4` to bucket allowlist; create recording-TTL job.
4. Land code (steel client, session branch, runner wiring, `live_view` event + iframe, report embed, MIME both ends, redaction, sweep_orphans).
5. Set Railway env: `QA_USE_STEEL=true`, `STEEL_API_KEY`, timeouts.
6. `railway up`; verify a run shows the live iframe + an MP4 in the report.

---

## Test plan

**Unit (no browser, mock Steel):**
- `steel.py`: `create_session`/`get_recording`/`release_session` happy + error paths; `release_session` idempotent (finally + sweep may both call).
- Runner failure paths: Steel unreachable at `start()` → `error` then `run_finished`; recording fetch times out → warning, run finishes, report renders **without** `<video>`; `save_artifact` fails → `/artifact?...recording.mp4` 404 not 500.
- Config gate: `use_steel=True` with missing `STEEL_API_KEY` fails at startup, not mid-run.
- `/artifact` returns `Content-Type: video/mp4` (not OS-dependent `mimetypes`).
- `report/html.py`: `<video>` present iff the artifact exists.
- `sweep_orphans`: null `steel_session_id` skipped; Steel 404 on release swallowed; one failure doesn't skip others.

**Browser-marked, against the live Steel API (the divergence coverage):**
- `BrowserSession` must learn the Steel config — it takes `(headless, artifacts_dir)` today and never sees `Settings`; add a `settings`/flag param before this suite can target Steel. Fixture skips if no `STEEL_API_KEY`.
- Run the **existing `-m browser` suite** over a Steel session — exercises real browser primitives over CDP.
- **Snapshot parity:** `build_snapshot()` on `many_inputs.html`/`composer.html`/`modal_overlay.html` — assert the **set of `(role, name)` pairs** matches local vs Steel (ignore `ref` strings).
- **2FA over CDP:** `complete_login()` + the webmail tab (`browser_email.py` `context.new_page()`) works on the Steel-connected context.
- End-to-end: a run produces a live `viewer_url` and a fetchable MP4; recording excludes login if V1 allows mid-session start.

---

## Observability

Per run at INFO: `browser=steel|local session=<id>`; `recording: bytes=<n>` or `skipped`; `steel session released`. `/health` includes `steel: enabled|disabled`.

---

## Open verification items (resolve early in the build)

- **V1 — Steel Cloud API:** session-create fields (`connect_url`, `viewer_url`), recording retrieval + **start/stop control** (decides login exclusion), session idle-TTL. **Blocking.**
- **V2 — Viewer embed:** confirm the WebRTC `viewer_url` embeds cleanly in an `<iframe>` from our origin (no auth wall that blocks embedding; sandbox attrs).

---

## History

- **v1–v3:** self-hosted `steel-browser` on Railway with an app-owned CDP-screencast pipeline. Abandoned once verification showed self-hosted lacks WebRTC/MP4 today (≈10 fps), which fails the 25 fps requirement.
- **v4 (this):** Steel **Cloud** — native 25 fps WebRTC viewer + native MP4, single Railway service, creds-through-vendor accepted. Carries forward the review's correctness fixes (`start()` in `try`, post-login recording start, `live_view` event after `start()`, MIME at the serving path, `<video>` only when present, `steel_session_id` reap, redaction, observability, real test plan).
