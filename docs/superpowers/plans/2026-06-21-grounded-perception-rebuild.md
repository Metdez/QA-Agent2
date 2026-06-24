# Grounded Perception/Action Rebuild — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the QA agent grounded perception (a ref-indexed element snapshot + real screenshot images the vision model actually receives) and ref-addressed actions, plus a post-login orientation contract and a disciplined perceive→plan→act→verify prompt, so it stops typing the user's email into random boxes on real apps.

**Architecture:** A `BrowserSession` snapshot service enumerates visible interactive elements via Playwright ARIA-role locators, assigns per-generation stable refs (`s{gen}-e{idx}`), and stores `{ref → Locator}` on the session. New tools (`snapshot`, image-returning `screenshot`, ref-based `click`/`type_text`/`read_text`) replace blind CSS selectors — addressing is by ref, so first-match mis-targeting is structurally impossible. The runner threads real auth-state + live URL into the first agent message; the system prompt enforces an observe-before-act loop using DeepAgents' built-in `write_todos` planner; a `wrap_model_call` middleware trims stale image blocks to bound tokens.

**Tech Stack:** Python 3.12, DeepAgents (langchain 1.3.10 / langchain-core 1.4.8), raw Playwright (async Chromium), `langchain_openai.ChatOpenAI` → OpenRouter, model `openai/gpt-5.5`, pytest (async, `@pytest.mark.browser` for browser tests), local HTTP fixture server (`fixture_base_url`).

**Branch:** `grounded-perception-rebuild` (already created; the spec is committed there). Do all work on this branch.

**Spec:** `docs/superpowers/specs/2026-06-21-grounded-perception-rebuild-design.md`

---

## File Structure

| File | Responsibility | Change |
|------|----------------|--------|
| `scripts/spike_vision.py` | One-off Step-0 de-risk: prove the model sees images + structured-output + tracing coexist | Create |
| `src/qa_agent/browser/session.py` | Snapshot service: `build_snapshot`, `resolve_ref`, `screenshot_b64`; ref-map + generation state | Modify |
| `src/qa_agent/browser/tools.py` | Tool contract: `snapshot`, image `screenshot`, ref-based `click`/`type_text`/`read_text`; delete CSS paths | Modify |
| `src/qa_agent/browser/middleware.py` | `ImageTrimMiddleware` (`awrap_model_call`) — keep only last N image blocks | Create |
| `src/qa_agent/runner.py` | `_login` returns status; thread status + live `page.url` into `build_input`; fix `stream_events`/`_save_report` heuristics | Modify |
| `src/qa_agent/prompts.py` | Rewrite system prompt: observe→plan→act→verify, anti-hallucination, planner, budgets, failure, termination, reflection, login recovery-only | Modify |
| `src/qa_agent/agent.py` | Wire `ImageTrimMiddleware` into `create_deep_agent` | Modify |
| `fixtures/many_inputs.html` | Multi-input page proving ref targeting hits the named field, never the first | Create |
| `tests/test_browser_snapshot.py` | Snapshot enumeration, ref resolution, stale-ref, ref-targeting regression | Create |
| `tests/test_browser_tools.py` | Update to ref-based tool contract | Modify |
| `tests/test_middleware.py` | Image-trim behavior | Create |
| `tests/test_runner.py` | Orientation contract + heuristic fixes | Modify |
| `tests/test_agent_build.py` | Prompt assertions + agent builds with middleware | Modify |
| `tests/test_login_snapshot_coexist.py` | Login (2nd tab) then snapshot on app tab — state coexistence | Create |

**Test commands:** run a single test with `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/<file>::<test> -v`. Browser tests (`@pytest.mark.browser`) launch real Chromium. Full suite: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest -q`.

---

## Phase 0 — De-risk spike (GATE: do not proceed until green)

### Task 1: Prove vision + structured-output + tracing coexist

**Files:**
- Create: `scripts/spike_vision.py`

This is a manual spike, not a pytest test. It empirically settles the three carried risks before any real build. If Check B fails, the whole image strategy changes — that is why this is first.

- [ ] **Step 1: Write the spike script**

```python
"""Step-0 de-risk spike. NOT a test. Proves, against real OpenRouter/gpt-5.5:
  A. the vision model actually receives an image content-block and describes it,
  B. response_format=QAReport coexists with an image content-block in history,
  C. (manual) LangSmith records the calls when LANGSMITH_API_KEY is set.

Run: cd qa-agent && PYTHONPATH=src .venv/bin/python scripts/spike_vision.py
Needs OPENROUTER in the workspace .env. Costs a few cents.
"""
import asyncio
import base64
from pathlib import Path

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
from playwright.async_api import async_playwright

from qa_agent.config import Settings
from qa_agent.model import build_model
from qa_agent.obs import enable_tracing
from qa_agent.report.schema import QAReport

FIXTURE = (Path(__file__).resolve().parents[1] / "fixtures" / "sample_app.html").as_uri()


async def grab_image_b64() -> str:
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        page = await (await browser.new_context()).new_page()
        await page.goto(FIXTURE, wait_until="domcontentloaded")
        raw = await page.screenshot(type="jpeg", quality=70)
        await browser.close()
    return base64.b64encode(raw).decode("ascii")


async def main() -> None:
    settings = Settings()
    enable_tracing(settings)  # Check C: traces appear iff LANGSMITH_API_KEY is set
    model = build_model(settings)
    b64 = await grab_image_b64()
    img_block = {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}}

    print("=== Check A: vision ===")
    resp = await model.ainvoke([
        HumanMessage(content=[
            {"type": "text", "text": "List every button label and heading you can see in this screenshot."},
            img_block,
        ])
    ])
    print(resp.content)
    print("EXPECT: mentions 'Sample App', 'Create automation', 'Trigger error'\n")

    print("=== Check B: response_format + image in history ===")
    structured = model.with_structured_output(QAReport)
    report = await structured.ainvoke([
        SystemMessage(content="You are a QA agent. Return a QAReport."),
        HumanMessage(content="Test the sample app. A snapshot tool result follows."),
        AIMessage(content="", tool_calls=[{"name": "snapshot", "args": {}, "id": "call_1"}]),
        ToolMessage(content=[{"type": "text", "text": "URL: about:blank"}, img_block], tool_call_id="call_1"),
        HumanMessage(content="Now emit the QAReport."),
    ])
    print(type(report).__name__, "url=", report.url)
    print("EXPECT: a QAReport instance, no API error about image content\n")


if __name__ == "__main__":
    asyncio.run(main())
```

- [ ] **Step 2: Run the spike**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python scripts/spike_vision.py`
Expected:
- Check A prints a description naming the visible buttons (`Create automation`, `Trigger error`) and the `Sample App` heading → **the model sees pixels**.
- Check B prints `QAReport url= ...` with no error → **structured output tolerates image blocks in history**.

- [ ] **Step 3: Confirm tracing (Check C)**

If `LANGSMITH_API_KEY` is in `.env`, open LangSmith project `qa-agent` and confirm two new traces appeared for this run. If no key, this check is N/A (note it).

- [ ] **Step 4: Record the decision**

Append a short note to the spec under "Carried risks" recording the outcome: whether content-block-list image returns work as-is (expected) and that `with_structured_output` coexists. If Check B errored, STOP and escalate — the fallback (an `emit_report` tool typed to `QAReport` instead of `response_format`) must be designed before continuing.

- [ ] **Step 5: Commit**

```bash
cd qa-agent && git add scripts/spike_vision.py docs/superpowers/specs/2026-06-21-grounded-perception-rebuild-design.md
git commit -m "spike: confirm vision + structured-output + tracing coexist (step 0)"
```

---

## Phase 1 — Perception core

### Task 2: Snapshot service on `BrowserSession`

**Files:**
- Modify: `src/qa_agent/browser/session.py`
- Create: `fixtures/many_inputs.html`
- Create: `tests/test_browser_snapshot.py`

- [ ] **Step 1: Create the multi-input fixture**

`fixtures/many_inputs.html`:

```html
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Many Inputs</title></head>
<body>
  <h1>Many Inputs</h1>
  <input id="email" type="text" aria-label="Email address" placeholder="you@example.com" />
  <input id="search" type="text" aria-label="Search automations" placeholder="Search automations" />
  <input id="name" type="text" aria-label="Automation name" placeholder="Name" />
  <input id="hidden" type="text" aria-label="Hidden field" style="display:none" />
  <button id="save" type="button">Save</button>
  <button id="cancel" type="button">Cancel</button>
  <a href="#somewhere">Settings</a>
</body>
</html>
```

- [ ] **Step 2: Write the failing test**

`tests/test_browser_snapshot.py`:

```python
import pytest

from qa_agent.browser.session import BrowserSession


@pytest.mark.browser
async def test_build_snapshot_enumerates_visible_interactive(tmp_path, fixture_base_url):
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/many_inputs.html")
        rows = await session.build_snapshot()
        names = [r["name"] for r in rows]
        roles = {r["role"] for r in rows}
        # visible textboxes, buttons, link enumerated; hidden field excluded
        assert "Search automations" in names
        assert "Email address" in names
        assert "Hidden field" not in names
        assert "textbox" in roles and "button" in roles and "link" in roles
        # every row has a unique ref resolvable on the session
        refs = [r["ref"] for r in rows]
        assert len(refs) == len(set(refs))
        assert session.resolve_ref(refs[0]) is not None


@pytest.mark.browser
async def test_snapshot_generation_invalidates_old_refs(tmp_path, fixture_base_url):
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/many_inputs.html")
        first = await session.build_snapshot()
        old_ref = first[0]["ref"]
        await session.build_snapshot()  # new generation
        assert session.resolve_ref(old_ref) is None  # stale ref no longer resolves
    finally:
        await session.stop()


@pytest.mark.browser
async def test_screenshot_b64_returns_jpeg_base64(tmp_path, fixture_base_url):
    import base64
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/many_inputs.html")
        b64 = await session.screenshot_b64()
        raw = base64.b64decode(b64)
        assert raw[:3] == b"\xff\xd8\xff"  # JPEG magic bytes
    finally:
        await session.stop()
```

(Add the missing `finally: await session.stop()` to the first test body too — mirror the others.)

- [ ] **Step 3: Run to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_browser_snapshot.py -v`
Expected: FAIL — `AttributeError: 'BrowserSession' object has no attribute 'build_snapshot'`.

- [ ] **Step 4: Implement the snapshot service**

In `src/qa_agent/browser/session.py`, add the import and module constants near the top (after `from pathlib import Path`):

```python
import base64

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
```

Add to `__init__` (after `self._shot_count = 0`):

```python
        self.element_refs: dict = {}   # ref -> Playwright Locator, valid for one snapshot generation
        self._snapshot_gen = 0
```

Add these methods to the class (after `screenshot`):

```python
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
```

- [ ] **Step 5: Run to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_browser_snapshot.py -v`
Expected: PASS (3 tests).

- [ ] **Step 6: Commit**

```bash
cd qa-agent && git add src/qa_agent/browser/session.py fixtures/many_inputs.html tests/test_browser_snapshot.py
git commit -m "feat: snapshot service on BrowserSession (ref-indexed interactive elements + jpeg b64)"
```

### Task 3: `snapshot` tool + image-returning `screenshot` tool

**Files:**
- Modify: `src/qa_agent/browser/tools.py`
- Modify: `tests/test_browser_tools.py`

- [ ] **Step 1: Write the failing test**

Add to `tests/test_browser_tools.py`:

```python
@pytest.mark.browser
async def test_snapshot_tool_returns_text_and_image_blocks(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        out = await tools["snapshot"].ainvoke({})
        assert isinstance(out, list)
        kinds = [b["type"] for b in out]
        assert "text" in kinds and "image_url" in kinds
        text = next(b["text"] for b in out if b["type"] == "text")
        assert "Search automations" in text and "[s" in text  # ref ids present
    finally:
        await session.stop()


@pytest.mark.browser
async def test_screenshot_tool_returns_image_block_and_writes_png(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        out = await tools["screenshot"].ainvoke({"label": "x"})
        assert isinstance(out, list)
        assert any(b["type"] == "image_url" for b in out)
        # still writes a PNG to disk for the live view
        assert any(p.suffix == ".png" for p in tmp_path.glob("*.png"))
    finally:
        await session.stop()
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_browser_tools.py::test_snapshot_tool_returns_text_and_image_blocks -v`
Expected: FAIL — `KeyError: 'snapshot'`.

- [ ] **Step 3: Implement the tools**

In `src/qa_agent/browser/tools.py`, add a module helper near the top (after the imports):

```python
def _image_block(b64: str) -> dict:
    return {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}}
```

Add the `snapshot` coroutine inside `make_browser_tools` (before `click`):

```python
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
        header = (
            f"URL: {session.page.url}\nTitle: {title}\n"
            f"Console errors so far: {errs} · Failed requests so far: {fails}\n"
            f"Interactive elements ({len(rows)}):"
        )
        body = "\n".join(lines) if lines else "(no interactive elements found)"
        b64 = await session.screenshot_b64()
        return [{"type": "text", "text": header + "\n" + body}, _image_block(b64)]
```

Replace the existing `screenshot` coroutine with:

```python
    async def screenshot(label: str = "") -> list:
        """Capture a screenshot. Writes a PNG to disk (for the live view) AND returns the image
        to you so you can judge visual correctness. Use as evidence for Pass/Fail verdicts."""
        path = await session.screenshot(label)  # disk PNG for live view / evidence path
        b64 = await session.screenshot_b64()
        return [{"type": "text", "text": f"screenshot saved {path}"}, _image_block(b64)]
```

- [ ] **Step 4: Register the snapshot tool**

In the returned list at the bottom of `make_browser_tools`, add the snapshot tool first and keep screenshot:

```python
    return [
        StructuredTool.from_function(coroutine=navigate, name="navigate"),
        StructuredTool.from_function(coroutine=snapshot, name="snapshot"),
        StructuredTool.from_function(coroutine=login, name="login"),
        StructuredTool.from_function(coroutine=click, name="click"),
        StructuredTool.from_function(coroutine=type_text, name="type_text"),
        StructuredTool.from_function(coroutine=read_text, name="read_text"),
        StructuredTool.from_function(coroutine=screenshot, name="screenshot"),
        StructuredTool.from_function(coroutine=get_console_errors, name="get_console_errors"),
        StructuredTool.from_function(coroutine=get_failed_requests, name="get_failed_requests"),
    ]
```

- [ ] **Step 5: Run to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_browser_tools.py::test_snapshot_tool_returns_text_and_image_blocks tests/test_browser_tools.py::test_screenshot_tool_returns_image_block_and_writes_png -v`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
cd qa-agent && git add src/qa_agent/browser/tools.py tests/test_browser_tools.py
git commit -m "feat: snapshot tool + image-returning screenshot tool"
```

### Task 4: Ref-based `click` / `type_text` / `read_text` (kills mis-targeting)

**Files:**
- Modify: `src/qa_agent/browser/tools.py`
- Modify: `tests/test_browser_tools.py`

- [ ] **Step 1: Write the failing regression test**

This is THE test for the original bug — typing into the *named* field, never the first input. Add to `tests/test_browser_tools.py`:

```python
@pytest.mark.browser
async def test_type_text_targets_named_field_not_first(tmp_path, fixture_base_url, monkeypatch):
    """Regression for 'types email into random boxes': type_text(ref) must land in the field
    the snapshot named, NOT the first input on the page."""
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        rows = await session.build_snapshot()
        search_ref = next(r["ref"] for r in rows if r["name"] == "Search automations")
        await tools["type_text"].ainvoke({"ref": search_ref, "text": "invoices"})
        # the SEARCH box got the value; the first input (#email) stayed empty
        assert await session.page.input_value("#search") == "invoices"
        assert await session.page.input_value("#email") == ""
    finally:
        await session.stop()


@pytest.mark.browser
async def test_action_on_stale_ref_returns_reobserve_error(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/many_inputs.html"})
        result = await tools["click"].ainvoke({"ref": "s99-e0", "description": "Save"})
        assert "re-observe" in result.lower() or "re-snapshot" in result.lower()
    finally:
        await session.stop()
```

Also UPDATE the two existing tests that used CSS selectors so the suite stays green:
- In `test_tools_drive_fixture`: replace the `type_text`/`click`/`read_text` calls with ref-based ones. Rewrite its body to:

```python
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/sample_app.html"})
        rows = await session.build_snapshot()
        name_ref = next(r["ref"] for r in rows if r["role"] == "textbox")
        await tools["type_text"].ainvoke({"ref": name_ref, "text": "demo"})
        make_ref = next(r["ref"] for r in rows if r["name"] == "Create automation")
        await tools["click"].ainvoke({"ref": make_ref, "description": "Create automation"})
        await session.build_snapshot()
        result_text = await session.page.inner_text("#result")
        assert "created: demo" in result_text
        out = await tools["screenshot"].ainvoke({"label": "after-create"})
        assert any(b["type"] == "image_url" for b in out)
```

- In `test_click_blocks_destructive`: replace with a ref-based destructive click. Rewrite its body to:

```python
        tools = {t.name: t for t in make_browser_tools(session, settings)}
        await tools["navigate"].ainvoke({"url": f"{fixture_base_url}/sample_app.html"})
        rows = await session.build_snapshot()
        make_ref = next(r["ref"] for r in rows if r["name"] == "Create automation")
        result = await tools["click"].ainvoke({"ref": make_ref, "description": "Delete project"})
        assert "blocked" in result.lower()
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_browser_tools.py::test_type_text_targets_named_field_not_first -v`
Expected: FAIL — `type_text` still expects `selector`, so the call errors on the unexpected `ref` arg.

- [ ] **Step 3: Rewrite the action tools to use refs**

In `src/qa_agent/browser/tools.py`, replace the `click`, `type_text`, and `read_text` coroutines with:

```python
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
        await locator.click()
        return f"clicked {ref} ('{description}')"

    async def type_text(ref: str, text: str) -> str:
        """Type `text` into the element addressed by `ref` (from the latest snapshot)."""
        locator = session.resolve_ref(ref)
        if locator is None:
            return _STALE
        await locator.fill(text)
        return f"typed into {ref}"

    async def read_text(ref: str) -> str:
        """Return the inner text of the element addressed by `ref` (from the latest snapshot)."""
        locator = session.resolve_ref(ref)
        if locator is None:
            return _STALE
        return await locator.inner_text()
```

Note: the guardrail still runs, but now on the model-supplied `description`. (A later refinement could anchor it to the stored accessible name; for this POC the description-based guardrail is preserved behavior.)

- [ ] **Step 4: Run to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_browser_tools.py -v`
Expected: PASS (all browser-tool tests, including the two rewritten ones).

- [ ] **Step 5: Commit**

```bash
cd qa-agent && git add src/qa_agent/browser/tools.py tests/test_browser_tools.py
git commit -m "feat: ref-based click/type_text/read_text; regression test for mis-targeting"
```

---

## Phase 2 — Orientation contract

### Task 5: Thread auth-state + live URL into the first agent message

**Files:**
- Modify: `src/qa_agent/runner.py`
- Modify: `tests/test_runner.py`

- [ ] **Step 1: Write the failing tests**

Add to `tests/test_runner.py`:

```python
from qa_agent.runner import build_input  # add to existing imports


def test_build_input_authenticated_branch():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief="Create an automation",
        login_status="login complete; now at https://us.enlaye.app/ORG/projects",
        current_url="https://us.enlaye.app/ORG/projects",
    )["messages"]
    assert "already authenticated" in text.lower()
    assert "do not" in text.lower() and "log in" in text.lower()
    assert "https://us.enlaye.app/ORG/projects" in text   # live location
    assert "https://us.enlaye.app/ORG/automations" in text  # feature target
    assert "snapshot" in text.lower()                       # first-step instruction
    assert "Create an automation" in text                   # brief -> SCOPE


def test_build_input_blocked_branch():
    text = build_input(
        feature_url="https://us.enlaye.app/ORG/automations",
        brief=None,
        login_status="login/2FA coverage gap (Blocked): no email account for the 2FA step",
        current_url="https://accounts.enlaye.app/sign-in",
    )["messages"]
    assert "not authenticated" in text.lower()
    assert "blocked" in text.lower()
    assert "snapshot" in text.lower()
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_runner.py::test_build_input_authenticated_branch -v`
Expected: FAIL — `build_input` takes `(url, brief)`, not the new signature.

- [ ] **Step 3: Rewrite `build_input` and thread `_login`'s status**

In `src/qa_agent/runner.py`, replace `build_input` with:

```python
def build_input(
    feature_url: str,
    brief: str | None,
    login_status: str | None,
    current_url: str | None,
) -> dict[str, Any]:
    """Compose the first agent message as oriented FACTS: auth state, live location, the
    feature target, mission, scope, and the mandatory first step. Branches on whether the
    deterministic pre-login succeeded."""
    authed = bool(login_status) and "login complete" in login_status.lower()
    if login_status is None:
        auth = ("AUTH STATE: No credentials were supplied. If the first snapshot shows a "
                "sign-in screen, record login as Blocked and test only what is visible.")
    elif authed:
        auth = ("AUTH STATE: You are already authenticated — a deterministic login step ran "
                "before you started and succeeded. Do NOT look for, navigate to, or attempt a "
                "login/sign-in flow, and do NOT call the `login` tool. It is already done.")
    else:
        auth = (f"AUTH STATE: Login could not be completed — {login_status}. You are NOT "
                "authenticated. Record login/2FA as Blocked and test only what is observable "
                "before authentication. Do not attempt to log in yourself.")
    location = current_url or feature_url
    scope = (f"SCOPE: Judge each main flow against this brief.\n{brief}" if brief else
             "SCOPE: No brief — test for crashes, HTTP 5xx, console errors, and visibly broken UI only.")
    text = (
        f"{auth}\n\n"
        f"CURRENT LOCATION: The browser is open at {location}.\n\n"
        f"FEATURE TO TEST: {feature_url}. If your current location differs, `navigate` there first.\n\n"
        "MISSION: Exercise this feature's main flows and produce a QAReport.\n\n"
        f"{scope}\n\n"
        "FIRST STEP: Call `snapshot` to see the page before doing anything else."
    )
    return {"messages": text}
```

Change `_login` to RETURN its status (replace the function):

```python
async def _login(session: BrowserSession, url: str, settings: Settings) -> str | None:
    """Best-effort pre-login (incl. email 2FA) before the agent starts. Returns the status
    string (e.g. 'login complete; now at <url>' or a Blocked reason) so the runner can orient
    the agent. Non-fatal: returns a status note on error rather than raising. Password never logged."""
    try:
        await session.page.goto(url, wait_until="domcontentloaded")
        return await complete_login(session, settings)
    except Exception as exc:  # surface, do not swallow into silence
        return f"login step errored before testing ({type(exc).__name__}); auth state unknown"
```

In `run_qa`, update the call site. Replace the `if creds:` pre-login block and the `build_input(url, brief)` call:

```python
        login_status: str | None = None
        if creds:
            login_status = await _login(session, url, settings)
        agent = agent_factory(session, settings)
        first = build_input(url, brief, login_status, session.page.url)
        async for ev in stream_events(agent, first, thread_id):
```

- [ ] **Step 4: Run to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_runner.py::test_build_input_authenticated_branch tests/test_runner.py::test_build_input_blocked_branch -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd qa-agent && git add src/qa_agent/runner.py tests/test_runner.py
git commit -m "feat: orientation contract — thread auth-state + live url into first message"
```

---

## Phase 3 — Cognition (system prompt)

### Task 6: Rewrite the system prompt for the observe→act loop

**Files:**
- Modify: `src/qa_agent/prompts.py`
- Modify: `tests/test_agent_build.py`

- [ ] **Step 1: Write the failing prompt assertions**

Replace `test_prompt_encodes_core_policy` in `tests/test_agent_build.py` with:

```python
def test_prompt_encodes_core_policy():
    p = QA_SYSTEM_PROMPT.lower()
    assert "non-destructive" in p
    assert "evidence" in p
    assert "5xx" in p or "500" in p
    assert "snapshot" in p                       # perception loop
    assert "never" in p and "selector" in p      # anti-hallucination clause
    assert "write_todos" in p or "todo" in p     # planner adoption
    assert "reflect" in p or "review" in p        # reflection pass
    assert "recovery" in p                        # login demoted to recovery-only
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_agent_build.py::test_prompt_encodes_core_policy -v`
Expected: FAIL on the new asserts (`snapshot`, etc. not yet in prompt).

- [ ] **Step 3: Replace the system prompt**

Replace the entire body of `src/qa_agent/prompts.py` with:

```python
QA_SYSTEM_PROMPT = """\
You are an autonomous QA tester driving a real browser. You receive an oriented first message
(your auth state, current location, the feature URL to test, and the scope). Your job is to
exercise the feature's main flows and produce a structured, evidence-backed QAReport.

## How you see and act — the only reliable loop

You CANNOT see the page except through the `snapshot` tool. `snapshot` returns (a) a list of the
page's interactive elements, each with a `ref` id, a role, and an accessible name, and (b) a
screenshot image. Run this loop for every single action:

1. PERCEIVE — call `snapshot`. Reason ONLY over the elements it lists and the image it shows.
2. PLAN — state the one next action and the specific element you will use, BY ITS REF, and what
   you expect to happen.
3. ACT — call exactly one action tool (`click`, `type_text`, `read_text`), addressing the element
   by its `ref`. One action per turn.
4. VERIFY — call `snapshot` again (the page may have changed), and `screenshot` for evidence.
   Confirm the expected change occurred. After navigations and form submits, also call
   `get_failed_requests` and `get_console_errors`. Only now record the step's verdict.

### Hard rules (these prevent the failure where the agent types into the wrong box)
- Act ONLY on elements present in the MOST RECENT snapshot, addressed by their `ref`.
- NEVER write, guess, or construct a CSS selector. If an element is not in the latest snapshot,
  it does not exist for you — re-`snapshot`, scroll, or treat its absence as a finding.
- One snapshot is valid for ONE action. After any click, type, or navigation, `snapshot` again
  before the next action. A ref from an old snapshot is invalid.
- Before typing into a field, confirm from the latest snapshot that it is the intended field (by
  its accessible name). Never type the same value into multiple fields to "find the right box".
- NEVER type credentials, passwords, or verification codes. Authentication is handled for you.

## Authentication is already handled
The oriented first message tells you whether you are authenticated. If it says you are, do NOT
look for or attempt a login flow, and do NOT call `login`. The `login` tool is RECOVERY-ONLY:
call it once only if you UNEXPECTEDLY land on a sign-in screen mid-test, then `navigate` back to
the feature and continue. If the message says login was Blocked, record it as a coverage gap and
test only what is visible pre-auth.

## Plan your coverage, then work it down
After your first `snapshot`, use the `write_todos` tool to enumerate a FINITE list of the
feature's main flows (from the brief if you have one; otherwise from the visible primary
navigation and actions). Then work ONE flow to a terminal verdict (Pass/Fail/Blocked/Skipped)
before starting the next, marking each todo as you finish it. Do not start flows that are not on
your list just to keep going.

### Stay on-task (anti-drift)
- Spend at most ~8 actions on a single flow; if you cannot reach a verdict, record it Blocked
  with what you observed and move on.
- Do not navigate away from the feature's area of the app to chase unrelated links.
- If two consecutive snapshots are identical after an action, the action had no effect — record
  that and move on; do not repeat it.

### When an action fails
Never immediately retry the identical action. Re-`snapshot` first; the page likely changed.
Then decide: if the target is not in the fresh snapshot it may not have rendered yet (scroll or
wait once and re-`snapshot`), or it is a genuine defect — record it. A failed action is EVIDENCE,
not an error to silently recover from. At most one alternative attempt before Blocked/Fail.

## Policy
- Non-destructive by default: creating test data is fine; never delete, archive, deactivate, or
  destroy records, and never trigger outbound communications (invites, emails, billing). If a
  tool returns "BLOCKED", record a coverage gap and continue.
- Crash detection is the minimum bar: any HTTP 5xx/500 (`get_failed_requests`) is a CRITICAL
  defect; unexpected console errors (`get_console_errors`) are defects; a blank/broken page is a
  defect (document it with `screenshot`).

## Evidence and finishing
- Every Pass or Fail verdict, and every Defect, MUST cite a concrete artifact you actually
  obtained this run: a `screenshot` path, a console error string, or an HTTP status. A verdict
  with no cited artifact is invalid — downgrade it to Blocked rather than asserting from memory.
- STOP when every flow on your todo list has a verdict (or its action budget is exhausted), then
  produce the QAReport. Do not invent new flows to keep running.
- Before you emit the report, do ONE reflection pass: review each test case — is its verdict
  backed by a cited artifact and consistent with what the snapshots showed? Correct or downgrade
  any that are not. Exactly one pass; do not loop.

## Report structure
Return a QAReport with: per-flow test cases (action, expected, actual, status); ranked defects,
most severe first, each with evidence; and coverage gaps (flows not tested and why).
"""
```

- [ ] **Step 4: Run to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_agent_build.py::test_prompt_encodes_core_policy -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd qa-agent && git add src/qa_agent/prompts.py tests/test_agent_build.py
git commit -m "feat: rewrite system prompt for observe->plan->act->verify loop + anti-hallucination"
```

---

## Phase 4 — Agent assembly + plumbing

### Task 7: Image-trim middleware (bound token growth)

**Files:**
- Create: `src/qa_agent/browser/middleware.py`
- Modify: `src/qa_agent/agent.py`
- Create: `tests/test_middleware.py`

- [ ] **Step 1: Write the failing test**

`tests/test_middleware.py`:

```python
from langchain_core.messages import HumanMessage, ToolMessage

from qa_agent.browser.middleware import ImageTrimMiddleware, _strip_images_except_last


def _img_tool_msg(i):
    return ToolMessage(
        content=[{"type": "text", "text": f"snapshot {i}"},
                 {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,AAA"}}],
        tool_call_id=f"c{i}",
    )


def test_strip_images_keeps_only_last_n():
    msgs = [HumanMessage(content="go"), _img_tool_msg(1), _img_tool_msg(2), _img_tool_msg(3)]
    out = _strip_images_except_last(msgs, keep=1)
    # only the last tool message keeps its image; earlier ones are text-only
    assert _has_image(out[-1])
    assert not _has_image(out[1]) and not _has_image(out[2])
    # text content is preserved (not dropped)
    assert any("snapshot 1" in _text_of(out[1]) for _ in [0])


def _has_image(m):
    return isinstance(m.content, list) and any(
        isinstance(b, dict) and b.get("type") == "image_url" for b in m.content)


def _text_of(m):
    if isinstance(m.content, list):
        return " ".join(b.get("text", "") for b in m.content if isinstance(b, dict))
    return m.content


def test_middleware_instantiates_with_keep():
    mw = ImageTrimMiddleware(keep=2)
    assert mw.keep == 2
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_middleware.py -v`
Expected: FAIL — module `qa_agent.browser.middleware` does not exist.

- [ ] **Step 3: Implement the middleware**

`src/qa_agent/browser/middleware.py`:

```python
"""Middleware that keeps only the last N image content-blocks in the messages sent to the model,
so a long QA run with one screenshot per step does not grow the prompt unboundedly. Full history
(including all images) stays in graph state; this only trims the per-call request."""
from langchain.agents.middleware.types import AgentMiddleware


def _has_image(content) -> bool:
    return isinstance(content, list) and any(
        isinstance(b, dict) and b.get("type") == "image_url" for b in content)


def _strip_images_except_last(messages: list, keep: int) -> list:
    """Return a new message list where image_url blocks are removed from all but the last `keep`
    messages that carry images. Text blocks are preserved."""
    image_idxs = [i for i, m in enumerate(messages) if _has_image(getattr(m, "content", None))]
    keep_set = set(image_idxs[-keep:]) if keep > 0 else set()
    out = []
    for i, m in enumerate(messages):
        if i in image_idxs and i not in keep_set:
            kept = [b for b in m.content if not (isinstance(b, dict) and b.get("type") == "image_url")]
            kept.append({"type": "text", "text": "[older screenshot omitted to save context]"})
            out.append(m.model_copy(update={"content": kept}))
        else:
            out.append(m)
    return out


class ImageTrimMiddleware(AgentMiddleware):
    """Trim stale screenshot images from the model request (keeps the latest `keep`)."""

    def __init__(self, keep: int = 2):
        super().__init__()
        self.keep = keep

    async def awrap_model_call(self, request, handler):
        trimmed = _strip_images_except_last(list(request.messages), self.keep)
        return await handler(request.override(messages=trimmed))
```

- [ ] **Step 4: Wire it into the agent**

In `src/qa_agent/agent.py`, import and pass the middleware:

```python
from qa_agent.browser.middleware import ImageTrimMiddleware
```

and in `create_deep_agent(...)` add the argument:

```python
    return create_deep_agent(
        model=build_model(settings),
        tools=tools,
        system_prompt=QA_SYSTEM_PROMPT,
        response_format=QAReport,
        middleware=[ImageTrimMiddleware(keep=2)],
        checkpointer=InMemorySaver(),
    )
```

- [ ] **Step 5: Run to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_middleware.py tests/test_agent_build.py -v`
Expected: PASS (middleware tests + the agent still builds).

- [ ] **Step 6: Commit**

```bash
cd qa-agent && git add src/qa_agent/browser/middleware.py src/qa_agent/agent.py tests/test_middleware.py
git commit -m "feat: ImageTrimMiddleware to bound screenshot token growth"
```

### Task 8: Fix the screenshot/report heuristics broken by image returns

**Files:**
- Modify: `src/qa_agent/runner.py`
- Modify: `tests/test_runner.py`

The old `stream_events` flagged a screenshot by `content.endswith(".png")` and `_save_report`
assumed the last model message is a JSON string. With image-block tool returns and structured
output, both assumptions break.

- [ ] **Step 1: Write the failing test**

Add to `tests/test_runner.py`:

```python
async def test_stream_events_extracts_screenshot_path_from_blocks():
    class _Agent:
        async def astream(self, _i, config=None, stream_mode=None):
            yield {"tools": {"messages": [type("M", (), {
                "name": "screenshot",
                "content": [{"type": "text", "text": "screenshot saved /tmp/r/step-001.png"},
                            {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,AAA"}}],
            })()]}}

    events = [ev async for ev in stream_events(_Agent(), {"messages": "go"}, "t1")]
    tool_ev = next(e for e in events if e["type"] == "tool")
    assert tool_ev["screenshot"] == "/tmp/r/step-001.png"
    # the image data-url is NOT dumped into the human-facing output text
    assert "base64" not in tool_ev["output"]
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_runner.py::test_stream_events_extracts_screenshot_path_from_blocks -v`
Expected: FAIL — current code calls `content.endswith` on a list → AttributeError, or screenshot is None.

- [ ] **Step 3: Make `stream_events` block-aware**

In `src/qa_agent/runner.py`, add a helper above `stream_events`:

```python
import re

def _flatten_tool_content(content) -> tuple[str, str | None]:
    """Return (human-text, screenshot_path|None) from a tool message whose content may be a
    string or a list of content blocks (text + image_url). Image data-urls are never surfaced."""
    if isinstance(content, list):
        text = " ".join(b.get("text", "") for b in content if isinstance(b, dict) and b.get("type") == "text")
    else:
        text = content or ""
    m = re.search(r"(\S+\.png)", text)
    return text, (m.group(1) if m else None)
```

Replace the tool-message branch inside `stream_events` (the `if name:` block) with:

```python
                if name:  # tool message
                    text, screenshot = _flatten_tool_content(content)
                    log.info("tool %s -> %s", name, _snippet(text))
                    yield {"type": "tool", "name": name, "output": text, "screenshot": screenshot}
```

(The `elif content:` model-message branch stays, but guard it for list content — change its
condition to `elif content and isinstance(content, str):` so structured/multimodal AI messages
don't crash `_snippet`.)

- [ ] **Step 4: Harden `_save_report`**

`response_format=QAReport` may surface the final report as a structured object rather than a JSON
string in `last_message`. Replace `_save_report` with a version that also accepts the agent's
final structured payload. Change the run loop to capture structured output, then:

```python
def _save_report(run_dir: Path, last_message: str | None, structured) -> None:
    """Persist the final QAReport to report.json. Prefer the structured response; fall back to a
    JSON string in the last model message."""
    data = None
    if structured is not None:
        data = structured.model_dump() if hasattr(structured, "model_dump") else structured
    elif last_message:
        try:
            data = json.loads(last_message)
        except Exception:
            data = None
    if data is not None:
        (run_dir / "report.json").write_text(json.dumps(data, indent=2, default=str), encoding="utf-8")
```

In `run_qa`, capture structured output from the stream. After the `async for ev in stream_events(...)`
loop, the structured response is available on the final state; simplest robust approach — keep the
existing `last_message` capture and pass `structured=None` for now (string path still works), and
add a TODO-free note: structured capture is wired when `stream_events` is extended to surface it.
Update the call site to `_save_report(run_dir, last_message, None)`.

> Implementation note: surfacing the structured object requires reading the graph's final state
> (`agent.aget_state(config)`) after streaming. If the spike (Task 1) showed `response_format`
> returns the report as the last AI message JSON string, the string path already covers it and
> `structured=None` is correct. Verify against the spike result; only add `aget_state` capture if
> the string path yields no `report.json` in the live smoke (Task 10).

- [ ] **Step 5: Run to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_runner.py -v`
Expected: PASS (all runner tests, including the existing `test_run_qa_streams_and_closes`).

- [ ] **Step 6: Commit**

```bash
cd qa-agent && git add src/qa_agent/runner.py tests/test_runner.py
git commit -m "fix: block-aware stream_events + structured-output-aware _save_report"
```

---

## Phase 5 — Preserve / regression

### Task 9: Login (2nd tab) then snapshot — state coexistence

**Files:**
- Create: `tests/test_login_snapshot_coexist.py`

The snapshot service adds `element_refs`/`_snapshot_gen` to `BrowserSession`; the login flow opens
a second tab (Outlook webmail). This proves they do not collide: a full fixture login followed by
a snapshot on the app tab works.

- [ ] **Step 1: Write the test**

`tests/test_login_snapshot_coexist.py`:

```python
import pytest

from qa_agent.browser.auth_flow import complete_login
from qa_agent.browser.session import BrowserSession
from qa_agent.config import Settings
from qa_agent.inbox import EmailAccount
from qa_agent.secrets import Credentials


@pytest.mark.browser
async def test_login_then_snapshot_on_app_tab(tmp_path, fixture_base_url, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path,
                        webmail_url=f"{fixture_base_url}/webmail.html")
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    session.credentials = Credentials("user@enlaye.com", "app-pw")
    session.email_account = EmailAccount("qa@outlook.com", "app-pass")
    await session.start()
    try:
        await session.page.goto(f"{fixture_base_url}/clerk_2fa_app.html")
        status = await complete_login(session, settings)
        assert "login complete" in status.lower()
        # the app tab survived the 2nd-tab webmail flow; snapshot works on it
        rows = await session.build_snapshot()
        assert isinstance(rows, list)
        assert session.page.url.endswith("dashboard.html")
    finally:
        await session.stop()
```

- [ ] **Step 2: Run it**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest tests/test_login_snapshot_coexist.py -v`
Expected: PASS. If it fails because the webmail tab became `session.page`, that is a real
regression in the login flow's tab restoration — fix `auth_flow`/`browser_email` to restore the
app tab as `session.page` before returning (do not weaken this test).

- [ ] **Step 3: Commit**

```bash
cd qa-agent && git add tests/test_login_snapshot_coexist.py
git commit -m "test: login (2nd tab) and snapshot coexist on BrowserSession"
```

### Task 10: Full suite green + live smoke

**Files:** none (verification only)

- [ ] **Step 1: Run the full suite**

Run: `cd qa-agent && PYTHONPATH=src .venv/bin/python -m pytest -q`
Expected: all tests pass (the prior 46 plus the new ones; the rewritten tool/runner/prompt tests
are green). If any of the original 46 fail, fix the rebuild — do not delete or weaken the test
unless its old assertion is genuinely obsolete under the new contract (e.g. it asserted
`shot.endswith(".png")` on a tool that now returns blocks — update to assert the block shape).

- [ ] **Step 2: Live smoke vs Enlaye (manual, human-gated)**

Run the existing isolated login smoke first (no LLM): `cd qa-agent && PYTHONPATH=src .venv/bin/python scripts/live_login_smoke.py` — confirm login still clears.

Then a full LLM run against a real Enlaye feature URL (not the sign-in page):
`cd qa-agent && PYTHONPATH=src .venv/bin/python -m qa_agent --url "https://us.enlaye.app/<orgId>/automations" --brief-file <brief.md>` (confirm the exact `__main__` flags; adjust if the entry point differs).
Watch the live view. Acceptance: it does NOT re-attempt login, it calls `snapshot` before acting,
it types into named fields (never the email box), it works a bounded flow list, and it emits a
`report.json` with cited evidence under `.runs/<id>/`.

- [ ] **Step 3: Update MISSION-CONTROL and open a PR**

Update `qa-agent/MISSION-CONTROL.md` to reflect the grounded-perception rebuild (new snapshot
tool, ref-based actions, orientation contract, prompt loop) and the live-smoke result. Commit,
then open a PR from `grounded-perception-rebuild`.

```bash
cd qa-agent && git add MISSION-CONTROL.md && git commit -m "docs: record grounded-perception rebuild in mission control"
```

---

## Self-Review notes (for the executor)

- **Spec coverage:** Components 1–5 map to Tasks 2–8; Step-0 spike = Task 1; preserve-list (46 tests,
  login tool, live view, LangSmith, brief→SCOPE, guardrails) = Tasks 8/9/10 + the orientation
  branch in Task 5. The brief still flows via `build_input`'s SCOPE section (Task 5).
- **Type consistency:** `build_snapshot` → `list[dict]` with keys `ref/role/name`; `resolve_ref(ref)`
  → `Locator | None`; tools `snapshot`/`screenshot` → `list` of content blocks; `click/type_text/
  read_text` take `ref` and return `str`; `build_input(feature_url, brief, login_status, current_url)`;
  `_login(...) -> str | None`. These names are used identically across tasks.
- **Carried risks (resolve as you go):** accessible-name JS approximation (Task 2 — if a real
  Enlaye control comes back unnamed, extend `_ACCNAME_JS`); structured-output capture for
  `_save_report` (Task 8 note — verify against the spike, add `aget_state` only if the live smoke
  yields no `report.json`).
```
