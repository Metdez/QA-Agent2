# Master Context Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persistent, operator-authored "master context" (stable product knowledge) set once via the web UI and injected into every QA run, distinct from the per-run feature brief.

**Architecture:** A flat markdown file on disk is the single source of truth (`data/master_context.md`), read/written through an isolated `context_store` module. The FastAPI server exposes `GET`/`PUT /context`. At run start, `run_qa()` reads the file once and `build_input()` renders it as a labeled `PRODUCT CONTEXT` section in the agent's oriented first message — `QA_SYSTEM_PROMPT` stays a pure behavioral contract (one clause added so it announces the new section). The web UI gains a textarea + explicit Save + an unsaved-edits guard on Run.

**Tech Stack:** Python 3.10+, pydantic-settings, FastAPI, vanilla JS (no build step), pytest (`asyncio_mode=auto`).

**Spec:** `docs/superpowers/specs/2026-06-24-master-context-design.md`

**Run tests with:** `PYTHONPATH=src ../.venv/bin/pytest -m "not browser"` (from inside `qa-agent/`).

---

### Task 1: Config — `context_file` setting

**Files:**
- Modify: `src/qa_agent/config.py`
- Test: `tests/test_config.py`

- [ ] **Step 1: Write the failing test**

Append to `tests/test_config.py`:

```python
def test_context_file_default_anchored_to_project(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.delenv("QA_CONTEXT_FILE", raising=False)
    s = Settings()
    # Anchored to the project root (qa-agent/data/...), never a bare CWD-relative path.
    assert s.context_file.is_absolute()
    assert s.context_file.parent.name == "data"
    assert s.context_file.name == "master_context.md"


def test_context_file_env_override(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setenv("QA_CONTEXT_FILE", "/tmp/custom_ctx.md")
    s = Settings()
    assert str(s.context_file) == "/tmp/custom_ctx.md"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_config.py -v`
Expected: FAIL — `AttributeError: 'Settings' object has no attribute 'context_file'`

- [ ] **Step 3: Add the setting**

In `src/qa_agent/config.py`, immediately after the `artifacts_dir: Path = _PROJECT / ".runs"` line (currently line 41), add:

```python
    # Persistent operator-authored product knowledge, injected into every run's first message.
    context_file: Path = Field(
        default=_PROJECT / "data" / "master_context.md",
        validation_alias="QA_CONTEXT_FILE",
    )
```

(`Field` is already imported at the top of the file. `populate_by_name=True` is already set, so tests can construct `Settings(context_file=...)` by name.)

- [ ] **Step 4: Run test to verify it passes**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_config.py -v`
Expected: PASS (all config tests)

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/config.py tests/test_config.py
git commit -m "feat(config): add context_file setting for master context"
```

---

### Task 2: Storage — `context_store` module

**Files:**
- Create: `src/qa_agent/context_store.py`
- Test: `tests/test_context_store.py`

- [ ] **Step 1: Write the failing test**

Create `tests/test_context_store.py`:

```python
from qa_agent.config import Settings
from qa_agent.context_store import load_master_context, save_master_context


def _settings(tmp_path):
    return Settings(context_file=tmp_path / "ctx.md")


def test_load_returns_empty_when_absent(tmp_path):
    assert load_master_context(_settings(tmp_path)) == ""


def test_save_then_load_round_trips(tmp_path):
    s = _settings(tmp_path)
    save_master_context(s, "Enlaye is a risk platform.\nUsers are controllers.")
    assert load_master_context(s) == "Enlaye is a risk platform.\nUsers are controllers."


def test_save_creates_parent_dir(tmp_path):
    s = Settings(context_file=tmp_path / "nested" / "deep" / "ctx.md")
    save_master_context(s, "hello")
    assert load_master_context(s) == "hello"


def test_load_returns_empty_and_does_not_raise_on_unreadable(tmp_path):
    # A directory at the file path makes read_text raise — load must swallow and return "".
    p = tmp_path / "ctx.md"
    p.mkdir()
    assert load_master_context(Settings(context_file=p)) == ""
```

- [ ] **Step 2: Run test to verify it fails**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_context_store.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'qa_agent.context_store'`

- [ ] **Step 3: Write the module**

Create `src/qa_agent/context_store.py`:

```python
import os
import tempfile

from qa_agent.config import Settings
from qa_agent.obs import get_logger

log = get_logger(__name__)


def load_master_context(settings: Settings) -> str:
    """Read the persisted master context. Returns "" if the file is absent OR unreadable.
    Best-effort and non-fatal: a context-load failure must never abort a QA run."""
    path = settings.context_file
    try:
        return path.read_text(encoding="utf-8")
    except FileNotFoundError:
        return ""
    except Exception as exc:  # unreadable / wrong type must not break a run
        log.warning("could not read master context at %s: %s", path, exc)
        return ""


def save_master_context(settings: Settings, text: str) -> None:
    """Persist master context atomically: write to a temp file in the same directory, then
    os.replace() onto the target so a crash mid-write cannot truncate the file future runs read."""
    path = settings.context_file
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(text)
        os.replace(tmp, path)
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise
```

- [ ] **Step 4: Run test to verify it passes**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_context_store.py -v`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/context_store.py tests/test_context_store.py
git commit -m "feat(store): add atomic load/save for master context"
```

---

### Task 3: Prompt + `build_input` — render the PRODUCT CONTEXT section

**Files:**
- Modify: `src/qa_agent/prompts.py:2` (first sentence of `QA_SYSTEM_PROMPT`)
- Modify: `src/qa_agent/runner.py` (`build_input`, lines ~112-156)
- Test: `tests/test_runner.py`

- [ ] **Step 1: Write the failing tests**

Append to `tests/test_runner.py`:

```python
def test_build_input_renders_product_context_when_present():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief="Create an automation",
        login_status="login complete; now at https://us.enlaye.app/ORG/projects",
        current_url="https://us.enlaye.app/ORG/projects",
        master_context="Enlaye is a construction risk platform. Users are controllers.",
    )["messages"]
    assert "PRODUCT CONTEXT" in text
    assert "not test instructions" in text.lower()
    assert "construction risk platform" in text


def test_build_input_omits_product_context_when_empty():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief="Create an automation",
        login_status="login complete; now at https://us.enlaye.app/ORG/projects",
        current_url="https://us.enlaye.app/ORG/projects",
        master_context="",
    )["messages"]
    assert "PRODUCT CONTEXT" not in text


def test_build_input_omits_product_context_when_whitespace_only():
    text = build_input(
        feature_url="https://x/y", brief=None,
        login_status="login complete; now at https://x/y", current_url="https://x/y",
        master_context="   \n  ",
    )["messages"]
    assert "PRODUCT CONTEXT" not in text
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_runner.py -k product_context -v`
Expected: FAIL — `TypeError: build_input() got an unexpected keyword argument 'master_context'`

- [ ] **Step 3: Update `build_input` signature and body**

In `src/qa_agent/runner.py`, change the `build_input` signature (currently lines 112-117) to add the new param:

```python
def build_input(
    feature_url: str,
    brief: str | None,
    login_status: str | None,
    current_url: str | None,
    master_context: str | None = None,
) -> dict[str, Any]:
```

Then, inside `build_input`, after the `scope = (...)` assignment (currently ends at line 147) and before `text = (`, add:

```python
    product = ""
    if master_context and master_context.strip():
        product = (
            "PRODUCT CONTEXT (background facts about the product — not test instructions):\n"
            f"{master_context.strip()}\n\n"
        )
```

Then change the `text = (...)` composition (currently lines 148-155) to insert `product` right after the auth block:

```python
    text = (
        f"{auth}\n\n"
        f"{product}"
        f"CURRENT LOCATION: The browser is open at {location}.\n\n"
        f"FEATURE TO TEST: {feature_url}. If your current location differs, `navigate` there first.\n\n"
        "MISSION: Exercise this feature's main flows and produce a QAReport.\n\n"
        f"{scope}\n\n"
        "FIRST STEP: Call `snapshot` to see the page before doing anything else."
    )
```

- [ ] **Step 4: Update the system prompt's first-message enumeration**

In `src/qa_agent/prompts.py`, line 2-3, change:

```
You are an autonomous QA tester driving a real browser. You receive an oriented first message
(your auth state, current location, the feature URL to test, and the scope). Your job is to
```

to:

```
You are an autonomous QA tester driving a real browser. You receive an oriented first message
(your auth state, current location, product context, the feature URL to test, and the scope). Your job is to
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_runner.py -v`
Expected: PASS (new tests plus the existing `test_build_input_*` still pass — `master_context` defaults to `None`)

- [ ] **Step 6: Commit**

```bash
git add src/qa_agent/runner.py src/qa_agent/prompts.py tests/test_runner.py
git commit -m "feat(prompt): inject PRODUCT CONTEXT section into oriented first message"
```

---

### Task 4: Runner wiring — load context at run start

**Files:**
- Modify: `src/qa_agent/runner.py` (imports + `run_qa`, lines ~7-21 and ~226-227)
- Test: `tests/test_runner.py`

- [ ] **Step 1: Write the failing test**

Append to `tests/test_runner.py`:

```python
async def test_run_qa_injects_saved_master_context(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path, context_file=tmp_path / "ctx.md")
    from qa_agent.context_store import save_master_context
    save_master_context(settings, "Enlaye risk platform — controllers are the users.")

    captured = {}

    class _CapturingAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            captured["first"] = _input["messages"]
            yield {"tools": {"messages": [type("M", (), {"name": "snapshot", "content": "ok"})()]}}

    async def _fake_login(session, url, s):  # avoid real browser navigation
        return None

    monkeypatch.setattr("qa_agent.runner._reset_to_feature_url", _fake_login)

    events = []
    async for ev in run_qa(
        url="https://x/y", brief=None, creds=None, settings=settings,
        agent_factory=lambda session, s: _CapturingAgent(),
    ):
        events.append(ev)

    assert "Enlaye risk platform" in captured["first"]
    assert "PRODUCT CONTEXT" in captured["first"]
```

> Note: this test starts a real `BrowserSession` (it is NOT marked `browser`, but `run_qa` calls `session.start()`). If the suite policy is to keep this file browser-free, mark it `@pytest.mark.browser`. Check how `test_run_qa_streams_and_closes` is marked (it uses `@pytest.mark.browser`) and mark this test the same way:

```python
@pytest.mark.browser
async def test_run_qa_injects_saved_master_context(tmp_path, monkeypatch):
    ...
```

- [ ] **Step 2: Run test to verify it fails**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_runner.py -k injects_saved_master_context -m browser -v`
Expected: FAIL — assertion error: `"PRODUCT CONTEXT" not in captured["first"]` (context not yet wired in)

- [ ] **Step 3: Wire the load into `run_qa`**

In `src/qa_agent/runner.py`, add the import near the other `from qa_agent...` imports (after line 9, `from qa_agent.config import Settings`):

```python
from qa_agent.context_store import load_master_context
```

Then in `run_qa`, change the two lines that currently read (lines 226-227):

```python
        agent = agent_factory(session, settings)
        first = build_input(url, brief, login_status, session.page.url)
```

to:

```python
        # Read the persisted master context once, eagerly — pins this run's context at start so
        # a Save mid-run cannot mutate an in-flight run. The saved file is the single source of truth.
        master_context = load_master_context(settings)
        agent = agent_factory(session, settings)
        first = build_input(url, brief, login_status, session.page.url, master_context=master_context)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_runner.py -k injects_saved_master_context -m browser -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/runner.py tests/test_runner.py
git commit -m "feat(runner): load saved master context into every run"
```

---

### Task 5: Server — `GET`/`PUT /context` with size cap

**Files:**
- Modify: `src/qa_agent/server/app.py` (imports + new model + routes)
- Test: `tests/test_server.py`

- [ ] **Step 1: Write the failing tests**

Append to `tests/test_server.py`:

```python
def _patch_context_file(monkeypatch, tmp_path):
    monkeypatch.setattr(
        app_module, "Settings", lambda: Settings(context_file=tmp_path / "ctx.md")
    )


def test_get_context_empty_state_returns_empty_string(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_context_file(monkeypatch, tmp_path)
    client = TestClient(app_module.app)
    r = client.get("/context")
    assert r.status_code == 200
    assert r.json() == {"context": ""}


def test_put_then_get_context_round_trips(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_context_file(monkeypatch, tmp_path)
    client = TestClient(app_module.app)
    put = client.put("/context", json={"context": "Enlaye risk platform."})
    assert put.status_code == 200
    assert put.json() == {"ok": True}
    assert client.get("/context").json() == {"context": "Enlaye risk platform."}


def test_put_context_rejects_oversized_body(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_context_file(monkeypatch, tmp_path)
    client = TestClient(app_module.app)
    big = "x" * (app_module.MAX_CONTEXT_BYTES + 1)
    r = client.put("/context", json={"context": big})
    assert r.status_code == 413
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_server.py -k context -v`
Expected: FAIL — 404/405 on `/context` (route not defined) and `AttributeError: MAX_CONTEXT_BYTES`

- [ ] **Step 3: Add the model, constant, and routes**

In `src/qa_agent/server/app.py`, add the import after line 17 (`from qa_agent.secrets import Credentials`):

```python
from qa_agent.context_store import load_master_context, save_master_context
```

After the `_QUEUES` declaration (line 25), add the size cap constant:

```python
MAX_CONTEXT_BYTES = 16 * 1024  # cap injected-into-every-call product context; prevents token bloat
```

After the `RunRequest` model (ends line 35), add:

```python
class ContextBody(BaseModel):
    context: str
```

After the `index()` route (ends line 39), add the two routes:

```python
@app.get("/context")
def get_context() -> dict:
    """Return the persisted master context. Empty state is {"context": ""}, never a 404."""
    return {"context": load_master_context(Settings())}


@app.put("/context")
def put_context(body: ContextBody) -> dict:
    """Persist master context. Rejects oversized bodies so it can't bloat every run's prompt."""
    if len(body.context.encode("utf-8")) > MAX_CONTEXT_BYTES:
        raise HTTPException(status_code=413, detail=f"context exceeds {MAX_CONTEXT_BYTES} bytes")
    save_master_context(Settings(), body.context)
    return {"ok": True}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_server.py -k context -v`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/server/app.py tests/test_server.py
git commit -m "feat(server): add GET/PUT /context with size cap"
```

---

### Task 6: Frontend — master-context section, Save, unsaved-edits guard

**Files:**
- Modify: `src/qa_agent/server/static/index.html`
- Test: `tests/test_server.py` (served-HTML smoke test) + manual verification

- [ ] **Step 1: Write the failing test**

Append to `tests/test_server.py`:

```python
def test_index_contains_master_context_section(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    client = TestClient(app_module.app)
    html = client.get("/").text
    assert 'id="master_context"' in html
    assert 'id="save-context"' in html
    assert "Master context" in html
```

- [ ] **Step 2: Run test to verify it fails**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_server.py -k master_context_section -v`
Expected: FAIL — assertion error (`id="master_context"` not in served HTML)

- [ ] **Step 3: Add the HTML section**

In `src/qa_agent/server/static/index.html`, inside `<div class="form-grid">` (after line 51), insert as the FIRST child — before the Feature URL block:

```html
    <div class="full">
      <label>Master context
        <span class="hint">(about the product — saved once, reused on every run)</span>
      </label>
      <textarea id="master_context" rows="4" placeholder="e.g. Enlaye is a construction-document risk platform. Users are project controllers. 'Risk register' = the table at /risks. Known quirk: the first page load after login is slow."></textarea>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:.15rem">
        <button id="save-context" type="button"
          style="padding:.35rem .9rem;background:#374151;color:#fff;border:none;border-radius:5px;font:600 .8rem system-ui;cursor:pointer">Save context</button>
        <span id="context-status" style="font-size:.75rem;color:#6b7280"></span>
      </div>
      <hr class="section-divider" />
    </div>
```

- [ ] **Step 4: Add the JS (load, save, char count, dirty-state)**

In `src/qa_agent/server/static/index.html`, inside `<script>`, after the line `const goBtn = document.getElementById('go');` (line 103), add:

```javascript
    const ctxEl = document.getElementById('master_context');
    const ctxStatus = document.getElementById('context-status');
    const saveCtxBtn = document.getElementById('save-context');
    const CTX_MAX = 16 * 1024;            // must match app.py MAX_CONTEXT_BYTES
    let savedContext = '';                // baseline for unsaved-change detection

    const ctxBytes = () => new Blob([ctxEl.value]).size;
    const ctxDirty = () => ctxEl.value !== savedContext;

    function renderCtxStatus() {
      const bytes = ctxBytes();
      const over = bytes > CTX_MAX;
      let msg = bytes + ' / ' + CTX_MAX + ' bytes';
      if (over) msg += ' — too long, trim before saving';
      else if (ctxDirty()) msg += ' — unsaved changes';
      else msg += ' — saved ✓';
      ctxStatus.textContent = msg;
      ctxStatus.style.color = over ? '#dc2626' : (ctxDirty() ? '#b45309' : '#16a34a');
    }

    async function loadContext() {
      try {
        const r = await fetch('/context');
        const { context } = await r.json();
        ctxEl.value = context || '';
        savedContext = ctxEl.value;
      } catch (e) { /* leave empty; render below shows 'unsaved' only if user types */ }
      renderCtxStatus();
    }

    ctxEl.addEventListener('input', renderCtxStatus);

    saveCtxBtn.onclick = async () => {
      if (ctxBytes() > CTX_MAX) { renderCtxStatus(); return; }
      saveCtxBtn.disabled = true;
      try {
        const r = await fetch('/context', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ context: ctxEl.value }),
        });
        if (!r.ok) throw new Error('save failed (' + r.status + ')');
        savedContext = ctxEl.value;
      } catch (e) {
        ctxStatus.textContent = 'Save failed: ' + e.message;
        ctxStatus.style.color = '#dc2626';
        saveCtxBtn.disabled = false;
        return;
      }
      saveCtxBtn.disabled = false;
      renderCtxStatus();
    };

    loadContext();
```

- [ ] **Step 5: Add the unsaved-edits guard to Run QA**

In `src/qa_agent/server/static/index.html`, at the very TOP of the `goBtn.onclick = async () => {` handler (currently line 123, before `logEl.innerHTML = '';`), add:

```javascript
      // The run reads master context from disk — block running with unsaved edits so the run
      // can't silently use a stale value the operator thinks they changed.
      if (ctxDirty()) {
        statusBar.textContent = 'You have unsaved master-context changes — Save (or reload) before running.';
        return;
      }
```

- [ ] **Step 6: Run the served-HTML test**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_server.py -k master_context_section -v`
Expected: PASS

- [ ] **Step 7: Manual verification in a browser**

```bash
PYTHONPATH=src ../.venv/bin/python -m qa_agent
```

Open http://127.0.0.1:8000 and confirm:
1. "Master context" textarea appears at the top, byte counter shows `0 / 16384 bytes — saved ✓`.
2. Type text → status flips to `— unsaved changes` (amber).
3. Click **Save context** → status flips to `— saved ✓` (green).
4. Reload the page → the saved text reappears in the textarea.
5. Edit the text WITHOUT saving, then click **Run QA** with a URL filled → run is blocked with the "unsaved master-context changes" message; Save, then Run proceeds.

- [ ] **Step 8: Commit**

```bash
git add src/qa_agent/server/static/index.html tests/test_server.py
git commit -m "feat(ui): master-context editor with save + unsaved-edits guard"
```

---

### Task 7: Gitignore `data/` + full-suite verification

**Files:**
- Modify: `.gitignore`

- [ ] **Step 1: Ignore the local context file**

In `.gitignore`, add under the `.runs/` line:

```
data/
```

- [ ] **Step 2: Run the full non-browser suite**

Run: `PYTHONPATH=src ../.venv/bin/pytest -m "not browser"`
Expected: PASS — all prior tests plus the new config/store/runner/server tests.

- [ ] **Step 3: Run the browser-marked test added in Task 4 (optional, needs Chromium)**

Run: `PYTHONPATH=src ../.venv/bin/pytest tests/test_runner.py -k injects_saved_master_context -m browser -v`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add .gitignore
git commit -m "chore: gitignore local master-context data dir"
```

---

## Self-Review

**Spec coverage:**
- Storage module (`context_store.py`, atomic write, best-effort load) → Task 2 ✓
- Config `context_file` anchored to `_PROJECT` → Task 1 ✓
- `GET`/`PUT /context`, `ContextBody`, size cap, empty-state-not-404 → Task 5 ✓
- `build_input` PRODUCT CONTEXT section (rendered when present, omitted when empty), "facts not instructions" label, placed after AUTH STATE before SCOPE → Task 3 ✓
- `run_qa` eager disk read, single source of truth (no `RunRequest` change) → Task 4 ✓
- Prompt enumeration clause → Task 3 Step 4 ✓
- Frontend section + Save + char count + unsaved-edits guard on Run → Task 6 ✓
- `.gitignore data/` → Task 7 ✓

**Placeholder scan:** No TBD/TODO; every code step shows full code; every test shows full assertions. ✓

**Type/name consistency:** `load_master_context(settings) -> str` and `save_master_context(settings, text) -> None` used identically in Tasks 2/4/5. `master_context` kw-arg name matches across `build_input` (Task 3) and `run_qa` call (Task 4). `MAX_CONTEXT_BYTES` (app.py) and `CTX_MAX` (JS) both = `16 * 1024`. `id="master_context"`/`id="save-context"`/`id="context-status"` consistent between HTML (Task 6 Step 3) and JS (Steps 4-5) and the test (Step 1). ✓

**Note for executor:** Task 4's test exercises a real `BrowserSession` (marked `@pytest.mark.browser`). If running in an environment without Chromium, that one test is expected to be skipped/excluded by `-m "not browser"`; everything else is browser-free.
