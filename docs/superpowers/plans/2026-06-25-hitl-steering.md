# HITL Steering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a human approve / edit / reject / respond to the QA agent's risky clicks during a live run, via the existing live view, using deepagents' native `interrupt_on` HITL with a pause timeout.

**Architecture:** Gate destructive/outbound clicks at the agent layer (`interrupt_on` + a `when` predicate reusing `guardrails.classify_action`). When the graph interrupts, `stream_events()` becomes a resume loop: it emits an `awaiting_input` event, waits (TTL-bounded) on a per-run inbox queue for a decision posted to `POST /steer/{run_id}`, then resumes the graph with `Command(resume=...)` — all inside one generator so the run never looks finished mid-pause.

**Tech Stack:** deepagents 0.6.11 / LangGraph 1.2.6 (`HumanInTheLoopMiddleware`, `Command`), FastAPI, pytest (`asyncio_mode = auto`).

**Spec:** `docs/superpowers/specs/2026-06-25-hitl-steering-design.md`

---

## File Structure

| File | Change | Responsibility |
|------|--------|----------------|
| `src/qa_agent/config.py` | modify | add `enable_steering`, `steer_pause_ttl` settings |
| `src/qa_agent/steering.py` | **create** | `SteerChannel` + `STEER_CHANNELS` registry (sibling of `live.py`'s `LIVE_SESSIONS`); decision-builder helper |
| `src/qa_agent/agent.py` | modify | wire `interrupt_on` for `click` when steering enabled |
| `src/qa_agent/browser/tools.py` | modify | when steering on, don't hard-block gated clicks (the gate handles them) |
| `src/qa_agent/runner.py` | modify | resume loop in `stream_events`; register/await channel + TTL in `run_qa` |
| `src/qa_agent/server/app.py` | modify | `POST /steer/{run_id}` (IDOR + 409 guards) |
| `src/qa_agent/server/static/index.html` | modify | steering panel driven by the event stream |
| `tests/test_*.py` | create/modify | per-task tests |

Run tests with `../.venv/bin/pytest -m "not browser"` (fast) unless a task says `-m browser`.

---

### Task 1: Steering settings

**Files:**
- Modify: `src/qa_agent/config.py:62-63` (after `record_video`)
- Test: `tests/test_config.py`

- [ ] **Step 1: Write the failing test**

Add to `tests/test_config.py`:

```python
def test_steering_defaults(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    from qa_agent.config import Settings
    s = Settings()
    assert s.enable_steering is True
    assert s.steer_pause_ttl == 120.0


def test_steering_env_override(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setenv("QA_ENABLE_STEERING", "false")
    monkeypatch.setenv("QA_STEER_PAUSE_TTL", "30")
    from qa_agent.config import Settings
    s = Settings()
    assert s.enable_steering is False
    assert s.steer_pause_ttl == 30.0
```

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_config.py::test_steering_defaults -v`
Expected: FAIL (`AttributeError: 'Settings' object has no attribute 'enable_steering'`)

- [ ] **Step 3: Add the settings fields**

In `src/qa_agent/config.py`, immediately after the `record_video` field (line 63):

```python
    # Human-in-the-loop steering: pause the run for human approval at risky actions.
    enable_steering: bool = Field(default=True, validation_alias="QA_ENABLE_STEERING")
    # Seconds to wait for a human decision before applying the fail-safe default (reject + continue).
    steer_pause_ttl: float = Field(default=120.0, validation_alias="QA_STEER_PAUSE_TTL")
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `../.venv/bin/pytest tests/test_config.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/config.py tests/test_config.py
git commit -m "feat(config): add steering settings (enable_steering, steer_pause_ttl)"
```

---

### Task 2: Steering channel registry

**Files:**
- Create: `src/qa_agent/steering.py`
- Test: `tests/test_steering.py`

This is the in-memory transport (one queue per run) mirroring `live.py`'s `LIVE_SESSIONS`. `build_decision()` maps the HTTP body shape to the LangGraph decision dict.

- [ ] **Step 1: Write the failing test**

Create `tests/test_steering.py`:

```python
import pytest
from qa_agent.steering import SteerChannel, STEER_CHANNELS, build_decision


def test_channel_registry_roundtrip():
    ch = SteerChannel(org="org1")
    STEER_CHANNELS["r1"] = ch
    try:
        assert STEER_CHANNELS["r1"].org == "org1"
        assert ch.awaiting is False
        ch.queue.put_nowait({"type": "approve"})
        assert ch.queue.get_nowait() == {"type": "approve"}
    finally:
        STEER_CHANNELS.pop("r1", None)


def test_build_decision_approve():
    assert build_decision("approve", None, None) == {"type": "approve"}


def test_build_decision_reject_and_respond_carry_message():
    assert build_decision("reject", "nope", None) == {"type": "reject", "message": "nope"}
    assert build_decision("respond", "go to checkout", None) == {
        "type": "respond", "message": "go to checkout"}


def test_build_decision_edit_wraps_args():
    d = build_decision("edit", None, {"ref": "s2-e4", "description": "Open settings"})
    assert d == {"type": "edit",
                 "edited_action": {"name": "click",
                                   "args": {"ref": "s2-e4", "description": "Open settings"}}}


def test_build_decision_rejects_unknown_type():
    with pytest.raises(ValueError):
        build_decision("frobnicate", None, None)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_steering.py -v`
Expected: FAIL (`ModuleNotFoundError: No module named 'qa_agent.steering'`)

- [ ] **Step 3: Create the module**

Create `src/qa_agent/steering.py`:

```python
"""In-memory human-steering transport for live runs.

One SteerChannel per run_id, mirroring live.py's LIVE_SESSIONS. Single-worker only:
the inbound POST /steer handler and the runner's resume loop share this dict in-process.
"""
import asyncio


class SteerChannel:
    """A run's inbound decision queue plus its 'paused, awaiting a human' flag.

    `awaiting` is set True by the runner BEFORE it emits `awaiting_input` and back to
    False once a decision is consumed, so POST /steer can 409 a decision for a run that
    is not currently paused (and avoid a race where a decision arrives before the wait).
    """

    def __init__(self, org: str) -> None:
        self.org = org
        self.queue: asyncio.Queue = asyncio.Queue()
        self.awaiting: bool = False


# run_id -> SteerChannel. Populated/popped by runner.run_qa, read by POST /steer.
STEER_CHANNELS: dict[str, SteerChannel] = {}

_ALLOWED = ("approve", "edit", "reject", "respond")


def build_decision(
    decision: str, message: str | None, edited_args: dict | None
) -> dict:
    """Map the POST /steer body to a LangGraph HumanInTheLoopMiddleware decision dict.

    Phase 1 gates only the `click` tool, so an `edit` rewraps click args.
    """
    if decision == "approve":
        return {"type": "approve"}
    if decision == "edit":
        return {"type": "edit",
                "edited_action": {"name": "click", "args": edited_args or {}}}
    if decision == "reject":
        return {"type": "reject", "message": message or "Rejected by user."}
    if decision == "respond":
        return {"type": "respond", "message": message or ""}
    raise ValueError(f"unknown decision type: {decision!r}; expected one of {_ALLOWED}")
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `../.venv/bin/pytest tests/test_steering.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/steering.py tests/test_steering.py
git commit -m "feat(steering): SteerChannel registry + decision builder"
```

---

### Task 3: Gate predicate + relax the hard block when steering is on

**Files:**
- Modify: `src/qa_agent/browser/tools.py:122-135` (the `click` tool)
- Test: `tests/test_browser_tools.py`

Today a destructive/outbound click is hard-blocked unless `allow_*` is set. When steering is on, the agent-layer interrupt (Task 4) handles approval *before* the tool runs, so the in-tool hard block must step aside for gated categories — otherwise an approved destructive click would still be blocked here.

- [ ] **Step 1: Write the failing test**

Add to `tests/test_browser_tools.py` (import `make_browser_tools`, `Settings` as the file already does; if not, add `from qa_agent.config import Settings`):

```python
async def test_click_block_is_bypassed_when_steering_on(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    from types import SimpleNamespace
    from qa_agent.browser.tools import make_browser_tools

    # Steering ON: destructive clicks are gated upstream, so the tool must NOT hard-block.
    settings = Settings(enable_steering=True, allow_destructive=False)

    clicked = {"n": 0}

    class _Loc:
        async def click(self):
            clicked["n"] += 1

    session = SimpleNamespace(resolve_ref=lambda ref: _Loc())
    tools = {t.name: t for t in make_browser_tools(session, settings)}
    out = await tools["click"].ainvoke({"ref": "s1-e0", "description": "Delete project"})
    assert "BLOCKED" not in out
    assert clicked["n"] == 1


async def test_click_still_blocks_when_steering_off(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    from types import SimpleNamespace
    from qa_agent.browser.tools import make_browser_tools

    settings = Settings(enable_steering=False, allow_destructive=False)
    session = SimpleNamespace(resolve_ref=lambda ref: SimpleNamespace())
    tools = {t.name: t for t in make_browser_tools(session, settings)}
    out = await tools["click"].ainvoke({"ref": "s1-e0", "description": "Delete project"})
    assert "BLOCKED" in out
```

Note: confirm the click-invocation idiom matches existing tests in this file (LangChain tools are invoked via `.ainvoke({...})`). If existing tests call the underlying function differently, mirror that.

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_browser_tools.py::test_click_block_is_bypassed_when_steering_on -v`
Expected: FAIL (the click is BLOCKED because the hard block still fires)

- [ ] **Step 3: Relax the hard block under steering**

In `src/qa_agent/browser/tools.py`, change the `click` body (lines 128-130) from:

```python
        action_type = classify_action(description)
        if not is_allowed(action_type, settings):
            return f"BLOCKED ({action_type}): '{description}' is non-destructive-policy protected. Skipped."
```

to:

```python
        action_type = classify_action(description)
        # When steering is on, destructive/outbound clicks pause for human approval at the
        # agent layer (interrupt_on) BEFORE this tool runs — so an approved click must not be
        # re-blocked here. When steering is off, keep the original hard block.
        if not settings.enable_steering and not is_allowed(action_type, settings):
            return f"BLOCKED ({action_type}): '{description}' is non-destructive-policy protected. Skipped."
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `../.venv/bin/pytest tests/test_browser_tools.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/browser/tools.py tests/test_browser_tools.py
git commit -m "feat(tools): let steering gate supersede the hard click block"
```

---

### Task 4: Wire interrupt_on into the agent

**Files:**
- Modify: `src/qa_agent/agent.py`
- Test: `tests/test_agent_build.py`

- [ ] **Step 1: Write the failing test**

Add to `tests/test_agent_build.py`:

```python
def test_steer_predicate_gates_only_risky_clicks():
    from qa_agent.agent import _should_gate_click
    from types import SimpleNamespace
    risky = SimpleNamespace(tool_call={"name": "click", "args": {"description": "Delete project"}})
    safe = SimpleNamespace(tool_call={"name": "click", "args": {"description": "Open builder"}})
    assert _should_gate_click(risky) is True
    assert _should_gate_click(safe) is False
```

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_agent_build.py::test_steer_predicate_gates_only_risky_clicks -v`
Expected: FAIL (`ImportError: cannot import name '_should_gate_click'`)

- [ ] **Step 3: Wire interrupt_on**

Replace the contents of `src/qa_agent/agent.py` with:

```python
from deepagents import create_deep_agent
from langchain.agents.middleware import InterruptOnConfig
from langgraph.checkpoint.memory import InMemorySaver

from qa_agent.browser.middleware import ImageTrimMiddleware
from qa_agent.browser.session import BrowserSession
from qa_agent.browser.tools import make_browser_tools
from qa_agent.config import Settings
from qa_agent.guardrails import classify_action
from qa_agent.model import build_model
from qa_agent.prompts import QA_SYSTEM_PROMPT
from qa_agent.report.schema import QAReport


def _should_gate_click(req) -> bool:
    """Pause only for destructive/outbound clicks; let safe clicks run uninterrupted.
    `req` is a LangGraph ToolCallRequest; `req.tool_call["args"]["description"]` is the
    human-visible click intent the agent passes."""
    description = (req.tool_call.get("args") or {}).get("description", "")
    return classify_action(description) != "safe"


def build_agent(session: BrowserSession, settings: Settings):
    """Assemble the DeepAgents QA agent bound to a live BrowserSession."""
    tools = make_browser_tools(session, settings)
    interrupt_on = None
    if settings.enable_steering:
        interrupt_on = {
            "click": InterruptOnConfig(
                allowed_decisions=["approve", "edit", "reject", "respond"],
                when=_should_gate_click,
            )
        }
    return create_deep_agent(
        model=build_model(settings),
        tools=tools,
        system_prompt=QA_SYSTEM_PROMPT,
        response_format=QAReport,
        middleware=[ImageTrimMiddleware(keep=2)],
        checkpointer=InMemorySaver(),
        interrupt_on=interrupt_on,
    )
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `../.venv/bin/pytest tests/test_agent_build.py -v`
Expected: PASS

If `test_agent_build.py` builds an agent and asserts on its shape, confirm it still passes with `interrupt_on=None` (steering defaults on, but a built agent with the HITL middleware should not break existing assertions; if an existing test constructs `Settings()` it now has steering on — set `enable_steering=False` in that test's Settings if it asserts a specific middleware list).

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/agent.py tests/test_agent_build.py
git commit -m "feat(agent): gate destructive/outbound clicks via interrupt_on"
```

---

### Task 5: Resume loop in stream_events

**Files:**
- Modify: `src/qa_agent/runner.py:114-133` (`stream_events`)
- Test: `tests/test_runner.py`

`stream_events` becomes a loop that survives interrupts. New optional kwargs keep the existing call sites/tests working: with no `steer_channel`, an interrupt auto-approves (never hangs).

- [ ] **Step 1: Write the failing test**

Add to `tests/test_runner.py`:

```python
from types import SimpleNamespace
from langgraph.types import Command
from qa_agent.steering import SteerChannel


class _InterruptThenFinishAgent:
    """First astream pass interrupts on a click; the resume pass completes normally."""
    def __init__(self):
        self.calls = 0

    async def astream(self, agent_input, config=None, stream_mode=None):
        self.calls += 1
        if self.calls == 1:
            hitl = {"action_requests": [{"name": "click",
                                         "args": {"ref": "s1-e2", "description": "Delete project"}}],
                    "review_configs": [{"action_name": "click",
                                        "allowed_decisions": ["approve", "edit", "reject", "respond"]}]}
            yield {"__interrupt__": (SimpleNamespace(value=hitl),)}
            return
        # resume pass: caller must have passed a Command(resume=...)
        assert isinstance(agent_input, Command)
        yield {"tools": {"messages": [type("M", (), {"name": "click", "content": "clicked s1-e2"})()]}}


async def test_stream_events_pauses_then_resumes_on_decision():
    ch = SteerChannel(org="o")
    ch.queue.put_nowait({"type": "approve"})  # decision already waiting
    events = []
    async for ev in stream_events(
        _InterruptThenFinishAgent(), {"messages": "go"}, thread_id="t1",
        steer_channel=ch, pause_ttl=5.0,
    ):
        events.append(ev)
    kinds = [e["type"] for e in events]
    assert "awaiting_input" in kinds
    assert "resumed" in kinds
    assert any(e["type"] == "tool" and e["name"] == "click" for e in events)
    awaiting = next(e for e in events if e["type"] == "awaiting_input")
    assert awaiting["action"]["name"] == "click"
    assert "approve" in awaiting["allowed_decisions"]


async def test_stream_events_times_out_to_reject():
    ch = SteerChannel(org="o")  # empty queue -> TTL fires
    events = []
    async for ev in stream_events(
        _InterruptThenFinishAgent(), {"messages": "go"}, thread_id="t2",
        steer_channel=ch, pause_ttl=0.05,
    ):
        events.append(ev)
    assert any(e["type"] == "steer_timeout" for e in events)
    assert any(e["type"] == "tool" for e in events)  # run continued after default reject
```

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_runner.py::test_stream_events_pauses_then_resumes_on_decision -v`
Expected: FAIL (`stream_events() got an unexpected keyword argument 'steer_channel'`)

- [ ] **Step 3: Implement the resume loop**

In `src/qa_agent/runner.py`, add imports near the top (with the other imports):

```python
import asyncio
from langgraph.types import Command
from qa_agent.steering import SteerChannel
```

(`asyncio` is already imported — don't duplicate it.)

Add this helper above `stream_events`:

```python
async def _await_decision(channel: "SteerChannel", ttl: float) -> tuple[dict, bool]:
    """Wait for a human decision on the channel, bounded by `ttl`. Returns
    (decision, timed_out). On timeout the fail-safe default rejects the gated action and
    lets the run continue, so an abandoned pause can't pin the browser/Steel session/slot."""
    channel.awaiting = True
    try:
        decision = await asyncio.wait_for(channel.queue.get(), timeout=ttl)
        return decision, False
    except asyncio.TimeoutError:
        return ({"type": "reject",
                 "message": "No human response within the pause window; skipped for "
                            "safety. Continue the run."}, True)
    finally:
        channel.awaiting = False
```

Replace the whole `stream_events` function (currently lines 114-133) with:

```python
async def stream_events(
    agent, agent_input: dict, thread_id: str,
    *, steer_channel: "SteerChannel | None" = None, pause_ttl: float = 120.0,
    redactor: Callable[[str], str] | None = None,
) -> AsyncIterator[dict]:
    """Consume a compiled graph's update stream and yield UI-friendly events.

    Survives human-in-the-loop interrupts: on an `__interrupt__`, emit `awaiting_input`,
    wait (TTL-bounded) for a decision on `steer_channel`, emit `resumed`/`steer_timeout`,
    then resume the SAME graph with Command(resume=...). The loop stays inside this one
    generator so the run only ends (and `__done__` only fires) at true completion.

    Event shapes:
      {"type": "message", "content": str}
      {"type": "tool", "name": str, "output": str, "screenshot": str | None}
      {"type": "awaiting_input", "action": {"name": str, "description": str}, "allowed_decisions": [str]}
      {"type": "resumed", "decision": str}
      {"type": "steer_timeout", "default_decision": str}
    """
    config = {"configurable": {"thread_id": thread_id}}
    redact_text = redactor or (lambda s: s)
    while True:
        hitl = None
        async for chunk in agent.astream(agent_input, config=config, stream_mode="updates"):
            if "__interrupt__" in chunk:
                hitl = chunk["__interrupt__"][0].value
                break
            for node, payload in chunk.items():
                for msg in (payload or {}).get("messages", []):
                    name = getattr(msg, "name", None)
                    content = getattr(msg, "content", "") or ""
                    if name:  # tool message
                        text, screenshot = _flatten_tool_content(content)
                        log.info("tool %s -> %s", name, _snippet(text))
                        yield {"type": "tool", "name": name, "output": text, "screenshot": screenshot}
                    elif content and isinstance(content, str):
                        log.info("model: %s", _snippet(content))
                        yield {"type": "message", "content": content}
        if hitl is None:
            return  # graph completed normally
        action = hitl["action_requests"][0]
        allowed = hitl["review_configs"][0]["allowed_decisions"]
        yield {
            "type": "awaiting_input",
            "action": {"name": action["name"],
                       "description": redact_text(action.get("args", {}).get("description", ""))},
            "allowed_decisions": list(allowed),
        }
        if steer_channel is None:
            decision, timed_out = {"type": "approve"}, False  # no channel: don't hang
        else:
            decision, timed_out = await _await_decision(steer_channel, pause_ttl)
        if timed_out:
            yield {"type": "steer_timeout", "default_decision": decision["type"]}
        else:
            yield {"type": "resumed", "decision": decision["type"]}
        agent_input = Command(resume={"decisions": [decision]})
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `../.venv/bin/pytest tests/test_runner.py -v`
Expected: PASS (including the pre-existing `test_stream_events_emits_step_and_tool`, which passes no channel and never interrupts)

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/runner.py tests/test_runner.py
git commit -m "feat(runner): interrupt-resume loop in stream_events with pause TTL"
```

---

### Task 6: Register the channel + redactor in run_qa

**Files:**
- Modify: `src/qa_agent/runner.py` (`run_qa`: register `SteerChannel`, pass it + ttl + redactor to `stream_events`, pop it in `finally`)
- Test: `tests/test_runner.py`

- [ ] **Step 1: Write the failing test**

Add to `tests/test_runner.py`:

```python
async def test_run_qa_registers_and_cleans_up_channel(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setattr("qa_agent.runner.assert_public_url", lambda url: None)
    from qa_agent.steering import STEER_CHANNELS
    settings = Settings(headless=True, artifacts_dir=tmp_path, record_video=False)
    seen = {}

    class _StubAgent:
        async def astream(self, _input, config=None, stream_mode=None):
            seen["registered"] = list(STEER_CHANNELS.keys())
            yield {"tools": {"messages": [type("M", (), {"name": "navigate", "content": "navigated (http 200)"})()]}}

    rid = "runA"
    async for _ in run_qa(
        url="https://example.com/x", brief=None, creds=None, settings=settings,
        agent_factory=lambda session, s: _StubAgent(), run_id=rid,
    ):
        pass
    assert rid in seen["registered"]          # channel existed during the run
    assert rid not in STEER_CHANNELS          # cleaned up in finally
```

This test uses a non-browser stub agent, so mark is not needed; but it does start a real `BrowserSession`. If `BrowserSession.start()` requires a browser even when the agent is stubbed, add `@pytest.mark.browser` and run under `-m browser`. Check how `test_run_qa_streams_and_closes` is marked (it is `@pytest.mark.browser`) and match it.

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_runner.py::test_run_qa_registers_and_cleans_up_channel -v` (add `-m browser` if you marked it)
Expected: FAIL (channel never registered)

- [ ] **Step 3: Wire the channel into run_qa**

In `src/qa_agent/runner.py`, add the import near the other `qa_agent` imports:

```python
from qa_agent.steering import STEER_CHANNELS, SteerChannel
from qa_agent.secrets import Credentials, redact
```

(`Credentials` is already imported from `qa_agent.secrets` — extend that line to also import `redact` rather than duplicating.)

In `run_qa`, right after the existing `LIVE_SESSIONS[thread_id] = (org_id, session)` line (~line 280), register the channel:

```python
        STEER_CHANNELS[thread_id] = SteerChannel(org_id)
```

Replace the `stream_events(...)` call (currently line 310) with:

```python
        _redactor = (lambda s: redact(s, creds, email_account.password if email_account else None))
        async for ev in stream_events(
            agent, first, thread_id,
            steer_channel=STEER_CHANNELS[thread_id],
            pause_ttl=settings.steer_pause_ttl,
            redactor=_redactor,
        ):
```

In the `finally` block, next to the existing `LIVE_SESSIONS.pop(thread_id, None)` (line 321), add:

```python
        STEER_CHANNELS.pop(thread_id, None)
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `../.venv/bin/pytest tests/test_runner.py -v` (add `-m browser` if marked)
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/runner.py tests/test_runner.py
git commit -m "feat(runner): register per-run SteerChannel + redacted steering events"
```

---

### Task 7: POST /steer/{run_id} endpoint

**Files:**
- Modify: `src/qa_agent/server/app.py` (add the route + a request model)
- Test: `tests/test_server.py`

- [ ] **Step 1: Write the failing test**

Add to `tests/test_server.py` (the `client` fixture and `DEFAULT_ORG_ID` import patterns already exist in this file):

```python
def test_steer_404_for_unknown_run(client):
    r = client.post("/steer/nope", json={"decision": "approve"})
    assert r.status_code == 404


def test_steer_409_when_not_awaiting(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    STEER_CHANNELS["r-wait"] = SteerChannel(DEFAULT_ORG_ID)  # awaiting defaults False
    try:
        r = client.post("/steer/r-wait", json={"decision": "approve"})
        assert r.status_code == 409
    finally:
        STEER_CHANNELS.pop("r-wait", None)


def test_steer_delivers_decision_when_awaiting(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    ch = SteerChannel(DEFAULT_ORG_ID)
    ch.awaiting = True
    STEER_CHANNELS["r-go"] = ch
    try:
        r = client.post("/steer/r-go", json={"decision": "respond", "message": "go to checkout"})
        assert r.status_code == 200
        assert ch.queue.get_nowait() == {"type": "respond", "message": "go to checkout"}
    finally:
        STEER_CHANNELS.pop("r-go", None)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_server.py::test_steer_404_for_unknown_run -v`
Expected: FAIL (404 route not defined → likely 405/404 mismatch; the assertion drives the implementation)

- [ ] **Step 3: Add the endpoint**

In `src/qa_agent/server/app.py`, add the import near the other `qa_agent` imports:

```python
from qa_agent.steering import STEER_CHANNELS, build_decision
```

Add a request model near `ContextBody` (line 83):

```python
class SteerBody(BaseModel):
    decision: str  # approve | edit | reject | respond
    message: str | None = None
    edited_args: dict | None = None
```

Add the route (place it after the `/events/{run_id}` route, ~line 205):

```python
@app.post("/steer/{run_id}")
async def steer(run_id: str, body: SteerBody, org: str = Depends(current_org)) -> dict:
    """Deliver a human decision to a paused run. 404 unknown/foreign run (IDOR), 409 if the
    run is not currently awaiting input, 400 on a malformed decision."""
    ch = STEER_CHANNELS.get(run_id)
    if ch is None or ch.org != org:
        raise HTTPException(status_code=404)
    if not ch.awaiting:
        raise HTTPException(status_code=409, detail="run is not awaiting input")
    try:
        decision = build_decision(body.decision, body.message, body.edited_args)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    ch.queue.put_nowait(decision)
    return {"ok": True}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `../.venv/bin/pytest tests/test_server.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/server/app.py tests/test_server.py
git commit -m "feat(server): POST /steer/{run_id} with IDOR + awaiting guards"
```

---

### Task 8: Steering panel in the live view

**Files:**
- Modify: `src/qa_agent/server/static/index.html`

No automated test (static UI). Verify manually with `/run` skill at the end.

- [ ] **Step 1: Find the SSE event handler**

Open `src/qa_agent/server/static/index.html` and locate where `/events/{run_id}` SSE messages are parsed (search for `EventSource`, `onmessage`, or the existing `live_view`/`run_finished` event handling). The new code hangs off the same switch on `ev.type`.

- [ ] **Step 2: Add a steering panel container**

Near the live-view element, add a hidden panel:

```html
<div id="steer-panel" style="display:none; border:1px solid #d33; padding:12px; margin-top:8px; border-radius:6px;">
  <div><strong>⏸ Agent paused — needs your call:</strong> <span id="steer-action"></span></div>
  <textarea id="steer-msg" placeholder="Optional note / guidance (used by Reject & Respond)" style="width:100%; margin:6px 0;"></textarea>
  <div>
    <button id="steer-approve">Approve</button>
    <button id="steer-reject">Reject</button>
    <button id="steer-respond">Respond &amp; steer</button>
  </div>
</div>
```

- [ ] **Step 3: Handle the new events + wire the buttons**

In the SSE `onmessage` switch (where `currentRunId` is the active run id), add:

```javascript
if (ev.type === "awaiting_input") {
  document.getElementById("steer-action").textContent =
    ev.action.name + (ev.action.description ? ": " + ev.action.description : "");
  document.getElementById("steer-panel").style.display = "block";
}
if (ev.type === "resumed" || ev.type === "steer_timeout") {
  document.getElementById("steer-panel").style.display = "none";
  document.getElementById("steer-msg").value = "";
}
```

After the EventSource is created (where `currentRunId` is known), wire the buttons once:

```javascript
async function sendSteer(decision) {
  const message = document.getElementById("steer-msg").value;
  await fetch(`/steer/${currentRunId}`, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({decision, message}),
  });
  document.getElementById("steer-panel").style.display = "none";
}
document.getElementById("steer-approve").onclick = () => sendSteer("approve");
document.getElementById("steer-reject").onclick = () => sendSteer("reject");
document.getElementById("steer-respond").onclick = () => sendSteer("respond");
```

Adapt variable names (`currentRunId`, the event variable) to whatever the file already uses. `edit` is omitted from the UI for phase 1 (Approve/Reject/Respond cover the workflow); the endpoint still supports it.

- [ ] **Step 4: Commit**

```bash
git add src/qa_agent/server/static/index.html
git commit -m "feat(ui): live-view steering panel (approve/reject/respond)"
```

---

### Task 9: Full suite + manual verification

- [ ] **Step 1: Run the fast suite**

Run: `../.venv/bin/pytest -m "not browser" -q`
Expected: all pass.

- [ ] **Step 2: Run the browser suite**

Run: `../.venv/bin/pytest -m browser -q`
Expected: all pass (or only pre-existing, unrelated failures — note them).

- [ ] **Step 3: Manual smoke (use the `run` skill or run the server)**

Start the server (`PYTHONPATH=src ../.venv/bin/python -m qa_agent`), launch a run against a page with a destructive action, confirm: the run pauses, the panel appears, Approve resumes the click, and walking away triggers `steer_timeout` after `QA_STEER_PAUSE_TTL`.

- [ ] **Step 4: Update the agent master space**

Add a knowledge atom `agent/knowledge/hitl-steering.md` (frontmatter: name/description/type=decision/updated) capturing: steering = native `interrupt_on` on risky clicks; the `stream_events` resume loop must stay one generator (or `__done__` tears down the live channel); pause TTL fail-safe = reject+continue; `STEER_CHANNELS` is single-worker in-memory like `LIVE_SESSIONS`; Supabase steering is live-only until finish. Add one INDEX.md line and link to `[[no-multi-worker]]` and `[[supabase-events-replay]]`. Run `python3 agent/check_links.py` (must print `OK`).

```bash
git add agent/
git commit -m "docs(agent): record HITL steering decisions"
```

---

## Deferred (named in the spec — do NOT build here)

- Free-form anytime barge-in chat.
- `ask_human` tool.
- `AsyncPostgresSaver` for durable pauses across redeploy.
- Supabase replay of paused runs.
- Two-humans presence/locking.
- Gating `navigate` / `type_text` / `login` (phase 1 gates `click` only; the seam is reusable).
