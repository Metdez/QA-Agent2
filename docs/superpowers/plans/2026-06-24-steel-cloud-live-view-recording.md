# Steel Cloud Live View + Recording Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run each QA run's browser on Steel Cloud, embed Steel's 25 fps WebRTC live viewer in the webapp during the run, and embed Steel's MP4 recording in the report.

**Architecture:** The app stays a single Railway service. `BrowserSession.start()` gains an env-gated branch: when `QA_USE_STEEL=true`, it creates a Steel Cloud session (`steel` SDK), connects Playwright via `connect_over_cdp(session.websocket_url)`, and exposes `session.session_viewer_url` for a live `<iframe>`. On finish, the runner fetches Steel's MP4, saves it as an org-guarded artifact, and `report/html.py` embeds it. Local Chromium remains the default (tests/dev untouched).

**Tech Stack:** Python 3.12, Playwright (async), FastAPI + SSE, pydantic-settings, the official `steel` Python SDK (sync → wrapped with `anyio.to_thread`), Supabase (Postgres + Storage) or local store.

**Reference spec:** `docs/superpowers/specs/2026-06-24-steel-live-view-recording-design.md`

---

## File structure

| File | Change | Responsibility |
|---|---|---|
| `src/qa_agent/browser/steel.py` | **create** | Steel Cloud client: `create_session`/`release_session`/`get_recording`, anyio-wrapped over the sync `steel` SDK. One file, mirrors the store seam. |
| `src/qa_agent/config.py` | modify | Add `use_steel`, `steel_api_key`, `steel_api_base`, `steel_connect_timeout_s`, `steel_recording_timeout_s`. |
| `src/qa_agent/browser/session.py` | modify | `start()`/`stop()` Steel branch; carry `settings` + `_steel` handle. |
| `src/qa_agent/store/types.py` | modify | `RunRecord.steel_session_id: str \| None`. |
| `src/qa_agent/store/local.py`, `supabase_store.py`, `base.py` | modify | Persist `steel_session_id` on create; `sweep_orphans` releases Steel sessions. |
| `supabase/migrations/<ts>_add_steel_session_id.sql` | **create** | `ALTER TABLE runs ADD COLUMN steel_session_id TEXT NULL;` |
| `src/qa_agent/runner.py` | modify | `start()` inside `try`; emit `live_view` after start; persist `steel_session_id`; fetch MP4 + release in `finally`; add `.mp4` to `_CONTENT_TYPES`. |
| `src/qa_agent/server/app.py` | modify | `/artifact` MIME for `.mp4`; `/health` `steel` flag. |
| `src/qa_agent/server/static/index.html` | modify | On `live_view` SSE event, show Steel viewer `<iframe>`; hide on `run_finished`. |
| `src/qa_agent/report/html.py` | modify | Embed `<video>` when `recording.mp4` artifact exists; else omit. |
| `requirements.txt` | modify | Add `steel`. |
| `tests/test_steel.py`, `tests/test_runner_steel.py`, `tests/test_report_video.py` | **create** | Unit coverage with a mocked SDK. |

---

## Task 1: Verify the Steel Cloud API — ✅ RESOLVED (live probe, 2026-06-24)

Ran against the live API with the real key. **Confirmed findings (these override earlier assumptions in this plan):**

- **SDK package is `steel-sdk`** (imports `from steel import Steel`). The PyPI `steel` package is an unrelated binary-struct parser — do **not** use it.
- **Env var is `STEEL_API`** (already in `.env`) — config alias must be `STEEL_API`, not `STEEL_API_KEY`.
- **Session fields:** `session.id`, `session.websocket_url` (`wss://connect.steel.dev?sessionId=…` — no apiKey in it; the SDK authenticates the create call via header, and `connect_over_cdp` likely needs the key appended — verify in Task 4), `session.session_viewer_url` (`https://app.steel.dev/sessions/{id}` — Steel **dashboard**, requires Steel login, NOT for embedding), `session.debug_url` (`https://api.steel.dev/v1/sessions/{id}/player` — the embeddable **player**).
- **Recording is rrweb-style EVENTS, not MP4.** `client.sessions.events(id)` returns a list of events; `session.event_count` tracks them; replay is via the `/player`. There is **no MP4 download** in `steel-sdk 0.5`. → The report "recording" is an embedded Steel **player iframe** (replay), not a self-contained `<video>`/`.mp4` artifact. **Tasks 3/6/9 are revised accordingly (see below).**
- **`sessions` methods:** `create, retrieve, list, release, release_all, events, context, files, live_details, captchas, computer`.
- **OPEN (V2 — the one remaining blocker):** the `/player` (`debug_url`) returns **403** on an unauthenticated request. Embedding for an anonymous webapp user (not logged into Steel) needs the documented embed URL form (`?interactive=…&showControls=…`) and possibly a viewer/share token. **Confirm the exact anonymous-embeddable URL before building the live-view + report-replay tasks.** Steel docs to consult: "Viewing and Embedding Live Sessions" + "Embed Session Recordings".

### V2 RESOLVED (Steel embed docs) — design is now FINAL

- **Live view + replay both use the UNAUTHENTICATED `debug_url` player** (`https://api.steel.dev/v1/sessions/{id}/player`). Embed: `<iframe src="{debug_url}?interactive=false" …>`. `interactive=false` = **watch-only** (default `true` would let viewers drive the browser — must set false). Anonymous-embeddable; we apply our **own** access control (org-scoped SSE for live; org-guarded `/report` for replay).
- **Connect URL must be constructed:** `wss://connect.steel.dev?apiKey={steel_api_key}&sessionId={session.id}` — NOT the raw `session.websocket_url`. (Carries the key → Task 11 redaction applies.)
- **No MP4 download / no HLS proxy in v1.** Recording-in-report = embed the same player, reconstructing the URL from the persisted `steel_session_id`. (Durable HLS-proxy is a future enhancement; retention of Steel-hosted replay is undocumented — note it.)

**Concrete plan deltas (supersede the original task bodies where they conflict):**
- `requirements.txt`: add **`steel-sdk`** (not `steel`).
- **Task 2 config:** `steel_api_key` uses `validation_alias="STEEL_API"`; keep timeouts; **drop** `steel_recording_timeout_s` (no fetch).
- **Task 3 `steel.py`:** `SteelSession{id, connect_url, debug_url}` where `connect_url = f"wss://connect.steel.dev?apiKey={key}&sessionId={s.id}"` and `debug_url = s.debug_url`. Methods: `create_session`, `release_session`. **Drop `get_recording`** entirely.
- **Task 4 session.py:** `connect_over_cdp(self._steel.connect_url)`; store `self.steel_debug_url = self._steel.debug_url`.
- **Task 6 runner:** after `start()`, emit `{"type":"live_view","url": f"{debug_url}?interactive=false"}`; persist `steel_session_id` (Task 5). **No recording fetch in `finally`** — just `session.stop()` (which releases the Steel session). Add `.mp4` to `_CONTENT_TYPES` is **dropped**.
- **Task 8 (.mp4 MIME):** **DROP** — no mp4 artifact is produced.
- **Task 9 report:** when the run's `steel_session_id` is set, render `<iframe class="recording" src="https://api.steel.dev/v1/sessions/{sid}/player?interactive=false" …>` (reconstruct from the id; the `/report` page is org-guarded). Omit when absent. Replaces the `<video>` approach.
- **Task 10 frontend:** iframe `src = data.url` from the `live_view` event (already `…?interactive=false`).
- **Task 11 redaction:** scrub `apiKey=…` from the constructed connect URL in surfaced errors (still needed). ✅ keep.
- **Task 12 parity:** keep; build `connect_url` the same way.

---

### Original spike procedure (kept for reference; already executed)

The one genuine unknown was **recording retrieval** (undocumented in the public quickstart). Resolved above against the live API.

**Files:**
- Create (throwaway): `scripts/steel_probe.py`

- [ ] **Step 1: Write the probe**

```python
# scripts/steel_probe.py — run once, manually, with a real STEEL_API_KEY in env. Not committed long-term.
import os, inspect
from steel import Steel

client = Steel(steel_api_key=os.environ["STEEL_API_KEY"])
s = client.sessions.create()
print("SESSION FIELDS:", {k: getattr(s, k, None) for k in ("id", "websocket_url", "session_viewer_url")})
print("SESSION dir:", [a for a in dir(s) if not a.startswith("_")])
# Recording surface — find the method/endpoint:
print("client.sessions methods:", [a for a in dir(client.sessions) if not a.startswith("_")])
# Look specifically for a recording accessor (events / recording / mp4):
for name in ("recording", "recordings", "events", "get_recording"):
    print(f"sessions.{name}?", hasattr(client.sessions, name))
client.sessions.release(s.id)
```

- [ ] **Step 2: Run it and record findings**

Run: `STEEL_API_KEY=... ../.venv/bin/python scripts/steel_probe.py`

**Record in this plan (edit the table below before continuing):**

| Question | Confirmed answer |
|---|---|
| CDP connect field | `session.websocket_url` (confirm) |
| Live viewer field | `session.session_viewer_url` (confirm; pattern `…/v1/sessions/{id}/player`) |
| Recording retrieval | **FILL IN** — SDK method or REST endpoint + returned format (mp4 bytes? a URL? rrweb events?) |
| Recording automatic vs start/stop | **FILL IN** — decides whether we can exclude the login/2FA window |
| Viewer embeds in `<iframe>`? | **FILL IN** — load `session_viewer_url` in a plain HTML `<iframe>`; any `X-Frame-Options`/CSP that blocks it? |

- [ ] **Step 3: Decide the two contingent points and note them here**

- **Recording source (Task 3 / Task 6):** if there's an MP4 download → fetch + store as `recording.mp4` (self-contained `<video>`). If recording is only replayable via `session_viewer_url` → embed that player URL in the report instead (Steel-hosted, org-gated; not self-contained — note the retention dependency).
- **Login exclusion (Task 6):** if start/stop control exists → start recording after `_login()`. If not → recording includes login; rely on org-guarded `/artifact` + TTL (Task 8 / deploy).

- [ ] **Step 4: Delete the probe**

```bash
rm scripts/steel_probe.py
```

No commit (throwaway). The findings now live in this plan.

---

## Task 2: Add the `steel` dependency and config fields

**Files:**
- Modify: `requirements.txt`
- Modify: `src/qa_agent/config.py:51-59`
- Test: `tests/test_config_steel.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_config_steel.py
from qa_agent.config import Settings

def test_use_steel_false_by_default():
    s = Settings(_env_file=None)
    assert s.use_steel is False

def test_use_steel_true_when_key_set():
    s = Settings(_env_file=None, use_steel=True, steel_api_key="sk-test")
    assert s.use_steel is True
    assert s.steel_api_key == "sk-test"
    assert s.steel_connect_timeout_s == 10
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_config_steel.py -v`
Expected: FAIL — `Settings` has no `use_steel`/`steel_api_key`.

- [ ] **Step 3: Add the fields**

In `requirements.txt`, add a line: `steel`

In `config.py`, after line 55 (`max_concurrent_runs`), add:

```python
    use_steel: bool = Field(default=False, validation_alias="QA_USE_STEEL")
    steel_api_key: str = Field(default="", validation_alias="STEEL_API_KEY")
    steel_api_base: str = Field(default="", validation_alias="STEEL_API_BASE")  # blank = SDK default
    steel_connect_timeout_s: float = Field(default=10.0, validation_alias="STEEL_CONNECT_TIMEOUT_S")
    steel_recording_timeout_s: float = Field(default=15.0, validation_alias="STEEL_RECORDING_TIMEOUT_S")
```

(`use_steel` is a real field here, not a computed property like `use_supabase`, because it's an explicit on/off gate.)

- [ ] **Step 4: Install the dep and run the test**

Run: `../.venv/bin/pip install steel && ../.venv/bin/pytest tests/test_config_steel.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add requirements.txt src/qa_agent/config.py tests/test_config_steel.py
git commit -m "feat(config): add Steel Cloud settings + steel dependency"
```

---

## Task 3: `browser/steel.py` — Steel Cloud client

Wrap the **sync** `steel` SDK with `anyio.to_thread.run_sync` (same pattern as `SupabaseRunStore._run`), so blocking HTTP calls don't stall the event loop.

**Files:**
- Create: `src/qa_agent/browser/steel.py`
- Test: `tests/test_steel.py`

- [ ] **Step 1: Write the failing test (mock the SDK — no network)**

```python
# tests/test_steel.py
import pytest
from unittest.mock import MagicMock, patch
from qa_agent.browser import steel

@pytest.fixture
def fake_sdk():
    sess = MagicMock(id="sess-1", websocket_url="wss://connect.steel.dev?apiKey=k&sessionId=sess-1",
                     session_viewer_url="https://api.steel.dev/v1/sessions/sess-1/player")
    client = MagicMock()
    client.sessions.create.return_value = sess
    with patch.object(steel, "_client", return_value=client) as c:
        yield client

async def test_create_session_returns_fields(fake_sdk):
    s = await steel.create_session(api_key="k", base="")
    assert s.id == "sess-1"
    assert s.connect_url.startswith("wss://")
    assert "player" in s.viewer_url

async def test_release_is_idempotent(fake_sdk):
    fake_sdk.sessions.release.side_effect = Exception("already gone")
    await steel.release_session("sess-1", api_key="k", base="")  # must NOT raise
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_steel.py -v`
Expected: FAIL — module `steel` has no `create_session`.

- [ ] **Step 3: Implement the client**

```python
# src/qa_agent/browser/steel.py
"""Steel Cloud client — a thin async wrapper over the sync `steel` SDK.

Steel hosts the remote browser; we connect Playwright to session.connect_url over CDP,
embed session.viewer_url for the live view, and fetch the MP4 recording at finish.
Mirrors the store/ seam: one file, anyio-wrapped so blocking SDK calls don't stall the loop.
"""
from dataclasses import dataclass

import anyio
from steel import Steel

from qa_agent.obs import get_logger

log = get_logger(__name__)


@dataclass
class SteelSession:
    id: str
    connect_url: str    # websocket_url — for connect_over_cdp
    viewer_url: str     # session_viewer_url — the live WebRTC player (embed in an <iframe>)


def _client(api_key: str, base: str) -> Steel:
    return Steel(steel_api_key=api_key, base_url=base) if base else Steel(steel_api_key=api_key)


async def create_session(*, api_key: str, base: str) -> SteelSession:
    def _do() -> SteelSession:
        s = _client(api_key, base).sessions.create()
        return SteelSession(id=s.id, connect_url=s.websocket_url, viewer_url=s.session_viewer_url)
    return await anyio.to_thread.run_sync(_do)


async def release_session(session_id: str, *, api_key: str, base: str) -> None:
    def _do() -> None:
        _client(api_key, base).sessions.release(session_id)
    try:
        await anyio.to_thread.run_sync(_do)
    except Exception as exc:  # idempotent: finally + sweep_orphans may both release
        log.warning("steel release_session %s failed (ignored): %s", session_id[:8], exc)


async def get_recording(session_id: str, *, api_key: str, base: str) -> bytes:
    # Task 1 fills this with the CONFIRMED retrieval call. Placeholder shapes (pick one):
    #   (a) MP4 download:  data = _client(...).sessions.recording(session_id) -> bytes
    #   (b) via REST:      httpx.get(f"{base}/v1/sessions/{session_id}/recording", headers=...).content
    # Implemented concretely once Task 1 confirms the endpoint/format.
    raise NotImplementedError("fill from Task 1 findings")
```

- [ ] **Step 4: Run the test**

Run: `../.venv/bin/pytest tests/test_steel.py -v`
Expected: PASS (the two tests don't touch `get_recording`).

- [ ] **Step 5: Implement `get_recording` from Task 1**

Replace the `NotImplementedError` body with the confirmed call from Task 1, and add a test:

```python
async def test_get_recording_returns_bytes(fake_sdk):
    fake_sdk.sessions.recording.return_value = b"\x00\x00\x00\x18ftypmp4"  # adjust to confirmed shape
    data = await steel.get_recording("sess-1", api_key="k", base="")
    assert data[:4] == b"\x00\x00\x00\x18"
```

Run: `../.venv/bin/pytest tests/test_steel.py -v` → PASS.

- [ ] **Step 6: Commit**

```bash
git add src/qa_agent/browser/steel.py tests/test_steel.py
git commit -m "feat(steel): Steel Cloud session client (create/release/recording)"
```

---

## Task 4: `session.py` — env-gated Steel branch

**Files:**
- Modify: `src/qa_agent/browser/session.py:34-57` (`__init__`, `start`), `:151-157` (`stop`)
- Test: `tests/test_session_steel.py`

- [ ] **Step 1: Write the failing test (mock steel + playwright connect)**

```python
# tests/test_session_steel.py
from unittest.mock import AsyncMock, MagicMock, patch
from qa_agent.browser.session import BrowserSession
from qa_agent.config import Settings

async def test_start_uses_steel_when_enabled(tmp_path):
    settings = Settings(_env_file=None, use_steel=True, steel_api_key="k")
    sess = BrowserSession(headless=True, artifacts_dir=tmp_path, settings=settings)
    fake_browser = MagicMock(contexts=[MagicMock(pages=[MagicMock()])])
    with patch("qa_agent.browser.session.steel.create_session",
               AsyncMock(return_value=MagicMock(id="s1", connect_url="wss://x", viewer_url="https://v"))) as cs, \
         patch("qa_agent.browser.session.async_playwright") as pw:
        pw.return_value.start = AsyncMock()
        pw.return_value.start.return_value.chromium.connect_over_cdp = AsyncMock(return_value=fake_browser)
        await sess.start()
    cs.assert_awaited_once()
    assert sess._steel.id == "s1"
    assert sess.steel_viewer_url == "https://v"
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_session_steel.py -v`
Expected: FAIL — `BrowserSession.__init__` has no `settings`.

- [ ] **Step 3: Implement**

In `session.py` `__init__` (line 34), add the param and handles:

```python
    def __init__(self, headless: bool, artifacts_dir: Path, settings=None):
        self.headless = headless
        self.settings = settings
        self._steel = None
        self.steel_viewer_url = None
        # ... existing fields unchanged ...
```

Replace `start()` (lines 51-57) with:

```python
    async def start(self) -> None:
        self._pw = await async_playwright().start()
        if self.settings is not None and self.settings.use_steel:
            from qa_agent.browser import steel
            self._steel = await steel.create_session(
                api_key=self.settings.steel_api_key, base=self.settings.steel_api_base)
            self.steel_viewer_url = self._steel.viewer_url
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
```

Add `import asyncio` at the top of `session.py`. Replace `stop()` (lines 151-157):

```python
    async def stop(self) -> None:
        if self._steel is not None and self.settings is not None:
            from qa_agent.browser import steel
            await steel.release_session(
                self._steel.id, api_key=self.settings.steel_api_key, base=self.settings.steel_api_base)
        elif self.context:
            await self.context.close()
            if self.browser:
                await self.browser.close()
        if self._pw:
            await self._pw.stop()
```

- [ ] **Step 4: Run the test**

Run: `../.venv/bin/pytest tests/test_session_steel.py tests/ -m "not browser" -v`
Expected: PASS (and no regression in existing non-browser tests).

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/browser/session.py tests/test_session_steel.py
git commit -m "feat(session): env-gated Steel Cloud branch in start/stop"
```

---

## Task 5: Persist `steel_session_id` on the run record

**Files:**
- Modify: `src/qa_agent/store/types.py` (RunRecord), `src/qa_agent/store/local.py:69`, `src/qa_agent/store/supabase_store.py:64`
- Create: `supabase/migrations/<ts>_add_steel_session_id.sql`
- Test: `tests/test_store_steel_id.py`

- [ ] **Step 1: Write the failing test (local store round-trips the field)**

```python
# tests/test_store_steel_id.py
from qa_agent.store.local import LocalRunStore
from qa_agent.store.types import RunRecord

async def test_local_store_persists_steel_session_id(tmp_path):
    store = LocalRunStore(tmp_path)
    await store.create_run(RunRecord(id="r1", org_id="o1", url="https://x", steel_session_id="sess-9"))
    got = await store.get_run("o1", "r1")
    assert got.steel_session_id == "sess-9"
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_store_steel_id.py -v`
Expected: FAIL — `RunRecord` has no `steel_session_id`.

- [ ] **Step 3: Implement**

In `store/types.py`, add to `RunRecord` (after `finished_at`):

```python
    steel_session_id: str | None = None
```

In `store/local.py` `create_run` / serialization and `get_run` / deserialization, include `steel_session_id` (follow how the other fields are written/read in that file). In `store/supabase_store.py` `create_run` (line 64), add `steel_session_id` to the inserted row dict, and in `get_run`/`list_runs` mapping read it back.

Create the migration `supabase/migrations/<timestamp>_add_steel_session_id.sql`:

```sql
ALTER TABLE runs ADD COLUMN steel_session_id TEXT NULL;
```

- [ ] **Step 4: Run the test**

Run: `../.venv/bin/pytest tests/test_store_steel_id.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/store/types.py src/qa_agent/store/local.py src/qa_agent/store/supabase_store.py supabase/migrations/
git commit -m "feat(store): persist steel_session_id on run record + migration"
```

---

## Task 6: Runner wiring — start-in-try, live_view event, recording fetch, release

**Files:**
- Modify: `src/qa_agent/runner.py:34` (`_CONTENT_TYPES`), `:252-327`
- Test: `tests/test_runner_steel.py`

- [ ] **Step 1: Write the failing test (mock session + steel + store)**

```python
# tests/test_runner_steel.py — drive run_qa with use_steel and assert wiring
# (Follow the existing tests/test_runner.py harness for constructing run_qa args + collecting events.)
async def test_emits_live_view_after_start(steel_run_harness):
    events = await steel_run_harness(viewer_url="https://api.steel.dev/v1/sessions/s1/player")
    types = [e["type"] for e in events]
    assert "live_view" in types
    lv = next(e for e in events if e["type"] == "live_view")
    assert lv["url"].endswith("/player")
    # ordering: run_started before live_view (start happens after run_started)
    assert types.index("run_started") < types.index("live_view")

async def test_steel_unreachable_emits_error(steel_run_harness):
    events = await steel_run_harness(start_raises=True)
    assert events[-1]["type"] == "run_finished"
    assert any(e["type"] == "error" for e in events)
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_runner_steel.py -v`
Expected: FAIL — no `live_view` event; `start()` outside the `try`.

- [ ] **Step 3: Implement the runner changes**

In `runner.py:34`, add `.mp4` to `_CONTENT_TYPES`:

```python
_CONTENT_TYPES = {".png": "image/png", ".json": "application/json",
                  ".html": "text/html", ".jsonl": "text/plain", ".mp4": "video/mp4"}
```

Construct the session with settings and move `start()` inside the `try`. Replace lines 252-263:

```python
    session = BrowserSession(headless=settings.headless, artifacts_dir=run_dir, settings=settings)
    session.credentials = creds
    session.email_account = email_account
    yield _emit({"type": "run_started", "thread_id": thread_id, "url": url})
    try:
        await session.start()
        if getattr(session, "_steel", None) is not None:
            # Persist the Steel session id so a redeploy can release a dangling session on boot.
            try:
                await run_store.set_steel_session_id(thread_id, session._steel.id)
            except Exception as exc:
                log.warning("run %s: set_steel_session_id failed: %s", thread_id[:8], exc)
        LIVE_SESSIONS[thread_id] = (org_id, session)
        if getattr(session, "steel_viewer_url", None):
            yield _emit({"type": "live_view", "url": session.steel_viewer_url})
        login_status: str | None = None
        if creds:
            login_status = await _login(session, url, settings)
        # (recording start-after-login, if Task 1 found start/stop control, goes here)
```

> **`set_steel_session_id`:** add this one-line UPDATE method to `RunStore` (`base.py` protocol + `local.py` + `supabase_store.py`) as part of this task — `local` rewrites the run.json with the id; `supabase` does `table("runs").update({"steel_session_id": sid}).eq("id", run_id)`. Add a unit test asserting the id round-trips after the call (mirror Task 5's test).

In the `finally` (after `await session.stop()` is currently called at line 286) — fetch + save the recording **before** `stop()` releases the session, and guard it:

```python
    finally:
        LIVE_SESSIONS.pop(thread_id, None)
        # Steel recording: fetch BEFORE stop() releases the session. Bounded + isolated.
        if getattr(session, "_steel", None) is not None:
            try:
                from qa_agent.browser import steel as _steel_mod
                data = await asyncio.wait_for(
                    _steel_mod.get_recording(session._steel.id,
                                             api_key=settings.steel_api_key, base=settings.steel_api_base),
                    timeout=settings.steel_recording_timeout_s)
                (run_dir / "recording.mp4").write_bytes(data)
            except Exception as exc:
                log.warning("run %s: steel recording fetch failed: %s", thread_id[:8], exc)
        await session.stop()
        # ... existing noise-audit + report + finish_run + artifact publish unchanged ...
```

Because `recording.mp4` lands in `run_dir` and `.mp4` is now in `_CONTENT_TYPES`, the existing publish loop (lines 318-326) uploads it automatically — no extra upload code.

Add `import asyncio` to `runner.py` if not present.

- [ ] **Step 4: Run the test**

Run: `../.venv/bin/pytest tests/test_runner_steel.py tests/test_runner.py -v`
Expected: PASS (new wiring + no regression).

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/runner.py tests/test_runner_steel.py
git commit -m "feat(runner): Steel wiring — start-in-try, live_view event, MP4 fetch+publish"
```

---

## Task 7: `sweep_orphans` releases dangling Steel sessions

**Files:**
- Modify: `src/qa_agent/store/local.py:98`, `src/qa_agent/store/supabase_store.py:117`, `src/qa_agent/server/app.py` (lifespan)
- Test: `tests/test_sweep_steel.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_sweep_steel.py
from unittest.mock import AsyncMock, patch
from qa_agent.store.local import LocalRunStore
from qa_agent.store.types import RunRecord

async def test_sweep_releases_steel_sessions(tmp_path):
    store = LocalRunStore(tmp_path)
    await store.create_run(RunRecord(id="r1", org_id="o1", url="https://x",
                                     status="running", steel_session_id="sess-1"))
    with patch("qa_agent.store.local.steel.release_session", AsyncMock()) as rel:
        n = await store.sweep_orphans(steel_api_key="k", steel_api_base="")
    assert n == 1
    rel.assert_awaited_once()  # called with "sess-1"
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_sweep_steel.py -v`
Expected: FAIL — `sweep_orphans` takes no steel args.

- [ ] **Step 3: Implement**

Change the `sweep_orphans` signature in `base.py`, `local.py`, `supabase_store.py` to `async def sweep_orphans(self, *, steel_api_key: str = "", steel_api_base: str = "") -> int`. After flipping `running -> error`, collect the orphaned rows' `steel_session_id` and best-effort `await steel.release_session(sid, api_key=..., base=...)` for each non-null one (the client already swallows errors). In `app.py` lifespan, pass `settings.steel_api_key`/`steel_api_base` into the existing `sweep_orphans()` call.

- [ ] **Step 4: Run the test**

Run: `../.venv/bin/pytest tests/test_sweep_steel.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/store/ src/qa_agent/server/app.py tests/test_sweep_steel.py
git commit -m "feat(store): sweep_orphans releases dangling Steel sessions on boot"
```

---

## Task 8: `/artifact` serves `.mp4` with the right Content-Type

**Files:**
- Modify: `src/qa_agent/server/app.py:257`
- Test: `tests/test_artifact_mp4.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_artifact_mp4.py — confirm the serving header is video/mp4, not OS-dependent
import qa_agent.server.app as appmod

def test_mp4_content_type_is_explicit():
    assert appmod._ARTIFACT_CTYPES.get(".mp4") == "video/mp4"
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_artifact_mp4.py -v`
Expected: FAIL — no `_ARTIFACT_CTYPES`.

- [ ] **Step 3: Implement**

In `app.py`, add a small explicit map and use it before falling back to `mimetypes`:

```python
_ARTIFACT_CTYPES = {".mp4": "video/mp4", ".png": "image/png", ".json": "application/json",
                    ".html": "text/html", ".jsonl": "text/plain"}
```

In the `/artifact` handler (line ~257), replace the `mimetypes.guess_type(name)[0] or "application/octet-stream"` expression with:

```python
        from pathlib import PurePosixPath
        ctype = _ARTIFACT_CTYPES.get(PurePosixPath(name).suffix) or mimetypes.guess_type(name)[0] or "application/octet-stream"
```

- [ ] **Step 4: Run the test**

Run: `../.venv/bin/pytest tests/test_artifact_mp4.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/server/app.py tests/test_artifact_mp4.py
git commit -m "fix(artifact): serve .mp4 as video/mp4 (not OS-dependent mimetypes)"
```

---

## Task 9: Report embeds the recording `<video>` when present

**Files:**
- Modify: `src/qa_agent/report/html.py` (`render_html`)
- Test: `tests/test_report_video.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_report_video.py
from pathlib import Path
from qa_agent.report.html import render_html
from qa_agent.report.schema import QAReport

def _minimal_report():
    return QAReport(summary="ok", url="https://x", passed=1, total=1, defects=[], test_cases=[])

def test_video_present_when_recording_exists(tmp_path):
    (tmp_path / "recording.mp4").write_bytes(b"x")
    html = render_html(_minimal_report(), run_dir=tmp_path, embed=True)
    assert "<video" in html and "recording.mp4" in html

def test_video_absent_when_no_recording(tmp_path):
    html = render_html(_minimal_report(), run_dir=tmp_path, embed=True)
    assert "<video" not in html
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_report_video.py -v`
Expected: FAIL — no `<video>` logic.

- [ ] **Step 3: Implement**

In `render_html`, near where the report body is assembled, conditionally build the video block (served via the org-guarded `/artifact` route — too large to inline, unlike screenshots):

```python
    video_html = ""
    if embed and (run_dir / "recording.mp4").exists():
        # run_id is the run_dir name; the /artifact route is org-guarded at request time.
        rid = run_dir.name
        video_html = (f'<video class="recording" controls preload="metadata" '
                      f'src="/artifact?run_id={rid}&name=recording.mp4"></video>')
```

Insert `{video_html}` near the top of the report body template. (Skip it in the standalone download variant — it only loads for an org-authorized session.)

- [ ] **Step 4: Run the test**

Run: `../.venv/bin/pytest tests/test_report_video.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/report/html.py tests/test_report_video.py
git commit -m "feat(report): embed Steel MP4 recording when present"
```

---

## Task 10: Frontend — show the Steel viewer iframe on `live_view`

**Files:**
- Modify: `src/qa_agent/server/static/index.html`

- [ ] **Step 1: Add the iframe element + handlers**

Near the existing `<img id="live">` element, add:

```html
  <iframe id="steelview" title="live browser view" style="display:none;width:100%;height:480px;border:0"
          sandbox="allow-scripts allow-same-origin"></iframe>
```

In the SSE event handler (where `run_started`/`run_finished` are handled, alongside `startLive`/`stopLive`):

```javascript
    function showSteel(url){ var f=document.getElementById('steelview'); f.src=url; f.style.display='block'; }
    function hideSteel(){ var f=document.getElementById('steelview'); f.src=''; f.style.display='none'; }
    // in onmessage switch:
    else if (data.type === 'live_view') { showSteel(data.url); }       // Steel runs: smooth viewer
    // in the run_finished handler, alongside stopLive():
    hideSteel();
```

- [ ] **Step 2: Manual smoke check**

Run the app with `QA_USE_STEEL=true` + a real key, start a run, confirm the iframe shows the live Steel viewer and disappears on finish.

Run: `PYTHONPATH=src ../.venv/bin/python -m qa_agent`

- [ ] **Step 3: Commit**

```bash
git add src/qa_agent/server/static/index.html
git commit -m "feat(ui): show Steel live viewer iframe during Steel runs"
```

---

## Task 11: Redact the Steel API key from surfaced errors

`connect_over_cdp` errors can include `websocket_url`, which carries `?apiKey=…`. Scrub it before it reaches the `{type:"error"}` event / `events.jsonl`.

**Files:**
- Modify: `src/qa_agent/runner.py` (the `except` at :280-283)
- Test: `tests/test_redact_steel.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_redact_steel.py
from qa_agent.runner import _scrub_steel
def test_scrubs_apikey_query():
    msg = "connect failed wss://connect.steel.dev?apiKey=sk-secret&sessionId=s1"
    assert "sk-secret" not in _scrub_steel(msg)
```

- [ ] **Step 2: Run it to verify it fails**

Run: `../.venv/bin/pytest tests/test_redact_steel.py -v`
Expected: FAIL — no `_scrub_steel`.

- [ ] **Step 3: Implement**

Add to `runner.py`:

```python
import re as _re
def _scrub_steel(text: str) -> str:
    return _re.sub(r"apiKey=[^&\s\"']+", "apiKey=***", text or "")
```

In the `except` block, change the emit to: `yield _emit({"type": "error", "message": _scrub_steel(str(exc))})`.

- [ ] **Step 4: Run the test**

Run: `../.venv/bin/pytest tests/test_redact_steel.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/runner.py tests/test_redact_steel.py
git commit -m "fix(runner): scrub Steel apiKey from surfaced connect errors"
```

---

## Task 12: Divergence coverage — browser-marked Steel run (gated)

**Files:**
- Create: `tests/test_steel_browser.py`
- Modify: `tests/conftest.py` (a `steel_settings` fixture that skips without `STEEL_API_KEY`)

- [ ] **Step 1: Write the gated browser test**

```python
# tests/test_steel_browser.py
import os, pytest
pytestmark = pytest.mark.browser

@pytest.fixture
def steel_settings():
    if not os.environ.get("STEEL_API_KEY"):
        pytest.skip("no STEEL_API_KEY — Steel browser test skipped")
    from qa_agent.config import Settings
    return Settings(_env_file=None, use_steel=True, steel_api_key=os.environ["STEEL_API_KEY"])

async def test_snapshot_parity_local_vs_steel(steel_settings, tmp_path):
    from qa_agent.browser.session import BrowserSession
    fixture = "file://" + os.path.abspath("tests/fixtures/many_inputs.html")
    def sig(rows): return {(r["role"], r["name"]) for r in rows}

    local = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await local.start(); await local.page.goto(fixture); local_rows = await local.build_snapshot(); await local.stop()

    remote = BrowserSession(headless=True, artifacts_dir=tmp_path, settings=steel_settings)
    await remote.start(); await remote.page.goto(fixture); steel_rows = await remote.build_snapshot(); await remote.stop()

    assert sig(local_rows) == sig(steel_rows), \
        f"parity gap local-only={sig(local_rows)-sig(steel_rows)} steel-only={sig(steel_rows)-sig(local_rows)}"
```

(Adjust the fixture path/filename to the actual files under `tests/`.)

- [ ] **Step 2: Run it (with a key) and locally (skips)**

Run: `../.venv/bin/pytest tests/test_steel_browser.py -m browser -v`
Expected: PASS with a key; SKIP without.

- [ ] **Step 3: Commit**

```bash
git add tests/test_steel_browser.py tests/conftest.py
git commit -m "test(steel): browser-marked snapshot parity local vs Steel (gated)"
```

---

## Deploy (after all tasks)

1. `supabase db push` (the `steel_session_id` migration) — **before** deploying code.
2. Add `video/mp4` to the `qa-artifacts` bucket MIME allowlist in Supabase Studio.
3. Create the recording-retention TTL job (`pg_cron`/Edge Function: delete `runs` row + its objects past N days) — recordings of authenticated sessions are sensitive.
4. Set Railway env: `QA_USE_STEEL=true`, `STEEL_API_KEY`, (optional `STEEL_API_BASE`), timeouts.
5. `railway up`; run one end-to-end — confirm the live iframe shows and the report has a playable MP4.
6. **Rollback:** set `QA_USE_STEEL=false` + redeploy (back to local Chromium); clean stuck rows with `UPDATE runs SET status='error' WHERE status='running' AND steel_session_id IS NOT NULL;`.

---

## Self-review notes (author)

- **Spec coverage:** live view (Task 4/6/10), recording (Task 1/3/6/9), org-gating (existing `/artifact` + SSE org scope), MIME both ends (Task 6 store + Task 8 serve), orphan reap (Task 5/7), redaction (Task 11), divergence test (Task 12), deploy/TTL (Deploy). Steel API unknown isolated to Task 1.
- **Contingency, not placeholder:** `steel.get_recording` and the login-exclusion are explicitly resolved by Task 1 (a real spike with real commands), then implemented — not left vague.
- **Types consistent:** `SteelSession{id, connect_url, viewer_url}` used in Tasks 3/4; `session._steel`, `session.steel_viewer_url`, `RunRecord.steel_session_id`, `_CONTENT_TYPES['.mp4']`, `_ARTIFACT_CTYPES` consistent across tasks.
