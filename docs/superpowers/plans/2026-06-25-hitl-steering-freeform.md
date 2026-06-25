# HITL Steering — Phase 2: always-available free-form steer box

> **For agentic workers:** subagent-driven, TDD, checkbox steps. Builds on phase 1 (`feat/hitl-steering`).

**Goal:** Let the operator type guidance to a running agent at ANY time (not only at approval gates); the message is folded into the agent's conversation at its next model turn.

**Architecture:** A custom `AgentMiddleware.abefore_model` drains a per-run free-form message queue (`SteerChannel.messages`) and returns `{"messages":[HumanMessage(...)]}` (appended via the `add_messages` reducer) before each model call — no interrupt, no pause, no resume-loop change. Transport reuses `steering.STEER_CHANNELS` keyed by `thread_id`. A new `POST /steer/{run_id}/message` feeds the queue and echoes a live `steer_message` event. The approval gates from phase 1 are unchanged and complementary.

**Tech Stack:** langchain `AgentMiddleware` (`abefore_model`, `langgraph.config.get_config`), `langchain_core.messages.HumanMessage`, FastAPI, pytest.

---

### Task P2-1: free-form message queue on SteerChannel

**Files:** Modify `src/qa_agent/steering.py`. Test: `tests/test_steering.py`.

- [ ] **Step 1: failing test** — add to `tests/test_steering.py`:
```python
def test_channel_drain_messages():
    ch = SteerChannel(org="o")
    assert ch.messages == []
    assert ch.drain_messages() == []
    ch.messages.append("go to checkout")
    ch.messages.append("ignore the banner")
    drained = ch.drain_messages()
    assert drained == ["go to checkout", "ignore the banner"]
    assert ch.messages == []  # drain empties the queue
```
- [ ] **Step 2:** `../.venv/bin/pytest tests/test_steering.py::test_channel_drain_messages -v` → FAIL (no `messages`/`drain_messages`).
- [ ] **Step 3:** In `SteerChannel.__init__`, after `self.awaiting = False`, add:
```python
        self.messages: list[str] = []  # free-form steering text injected before next model call
```
And add a method to the class:
```python
    def drain_messages(self) -> list[str]:
        """Pop and return all queued free-form steering messages (FIFO). Single event loop,
        so no lock needed: POST /steer/.../message appends, the steer middleware drains."""
        msgs = self.messages
        self.messages = []
        return msgs
```
- [ ] **Step 4:** `../.venv/bin/pytest tests/test_steering.py -v` → all pass.
- [ ] **Step 5:** commit `feat(steering): free-form message queue + drain on SteerChannel`.

---

### Task P2-2: SteerInjectionMiddleware + wire into build_agent

**Files:** Create `src/qa_agent/steer_middleware.py`. Modify `src/qa_agent/agent.py`. Test: `tests/test_steer_middleware.py`.

- [ ] **Step 1: failing test** — create `tests/test_steer_middleware.py`:
```python
import pytest
from langchain_core.messages import HumanMessage
from qa_agent.steer_middleware import SteerInjectionMiddleware
from qa_agent.steering import SteerChannel, STEER_CHANNELS


async def test_injects_drained_messages(monkeypatch):
    monkeypatch.setattr("qa_agent.steer_middleware.get_config",
                        lambda: {"configurable": {"thread_id": "t-mw"}})
    ch = SteerChannel(org="o")
    ch.messages.append("go to checkout")
    STEER_CHANNELS["t-mw"] = ch
    try:
        out = await SteerInjectionMiddleware().abefore_model({"messages": []}, None)
        assert out is not None
        msgs = out["messages"]
        assert len(msgs) == 1 and isinstance(msgs[0], HumanMessage)
        assert "go to checkout" in msgs[0].content
        assert ch.messages == []  # drained
    finally:
        STEER_CHANNELS.pop("t-mw", None)


async def test_no_messages_returns_none(monkeypatch):
    monkeypatch.setattr("qa_agent.steer_middleware.get_config",
                        lambda: {"configurable": {"thread_id": "t-empty"}})
    ch = SteerChannel(org="o")
    STEER_CHANNELS["t-empty"] = ch
    try:
        assert await SteerInjectionMiddleware().abefore_model({"messages": []}, None) is None
    finally:
        STEER_CHANNELS.pop("t-empty", None)


async def test_no_config_context_returns_none(monkeypatch):
    def _raise():
        raise RuntimeError("no config")
    monkeypatch.setattr("qa_agent.steer_middleware.get_config", _raise)
    assert await SteerInjectionMiddleware().abefore_model({"messages": []}, None) is None
```
- [ ] **Step 2:** run those → FAIL (module missing).
- [ ] **Step 3:** create `src/qa_agent/steer_middleware.py`:
```python
"""Middleware that injects free-form human-steering messages into a running agent.

Before each model call it drains the run's SteerChannel.messages queue and appends them as
HumanMessages (via the add_messages reducer), so an operator can redirect a live agent at
any time — the guidance lands at the next model turn. No interrupt/pause needed; the
approval-gate flow (interrupt_on) is separate and unaffected."""
from langchain.agents.middleware.types import AgentMiddleware
from langchain_core.messages import HumanMessage
from langgraph.config import get_config

from qa_agent.steering import STEER_CHANNELS


class SteerInjectionMiddleware(AgentMiddleware):
    async def abefore_model(self, state, runtime):
        try:
            cfg = get_config()
        except RuntimeError:
            return None  # not inside a graph run (e.g. unit context) — nothing to inject
        thread_id = (cfg.get("configurable") or {}).get("thread_id")
        ch = STEER_CHANNELS.get(thread_id) if thread_id else None
        if ch is None:
            return None
        msgs = ch.drain_messages()
        if not msgs:
            return None
        return {"messages": [
            HumanMessage(content=f"[Steering from human operator]: {m}") for m in msgs]}
```
- [ ] **Step 4:** In `src/qa_agent/agent.py`, import the middleware and add it when steering is on. Change the `create_deep_agent(... middleware=[ImageTrimMiddleware(keep=2)] ...)` so the middleware list is built first:
```python
from qa_agent.steer_middleware import SteerInjectionMiddleware
```
and in `build_agent`, before the `create_deep_agent(...)` call:
```python
    middleware = [ImageTrimMiddleware(keep=2)]
    if settings.enable_steering:
        middleware.append(SteerInjectionMiddleware())
```
then pass `middleware=middleware` to `create_deep_agent`.
- [ ] **Step 5:** `../.venv/bin/pytest tests/test_steer_middleware.py tests/test_agent_build.py -v` → all pass.
- [ ] **Step 6:** commit `feat(agent): SteerInjectionMiddleware for always-available steering`.

---

### Task P2-3: POST /steer/{run_id}/message endpoint

**Files:** Modify `src/qa_agent/server/app.py`. Test: `tests/test_server.py`.

- [ ] **Step 1: failing test** — add to `tests/test_server.py`:
```python
def test_steer_message_404_for_unknown_run(client):
    r = client.post("/steer/nope/message", json={"text": "hi"})
    assert r.status_code == 404


def test_steer_message_appends_and_echoes(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    import qa_agent.server.app as app_module
    import asyncio as _asyncio
    ch = SteerChannel(DEFAULT_ORG_ID)
    STEER_CHANNELS["r-msg"] = ch
    q = _asyncio.Queue()
    app_module._QUEUES["r-msg"] = (DEFAULT_ORG_ID, q)
    try:
        r = client.post("/steer/r-msg/message", json={"text": "go to checkout"})
        assert r.status_code == 200
        assert ch.messages == ["go to checkout"]          # queued for injection
        echoed = q.get_nowait()
        assert echoed == {"type": "steer_message", "text": "go to checkout"}
    finally:
        STEER_CHANNELS.pop("r-msg", None)
        app_module._QUEUES.pop("r-msg", None)


def test_steer_message_rejects_empty(client):
    from qa_agent.auth import DEFAULT_ORG_ID
    from qa_agent.steering import SteerChannel, STEER_CHANNELS
    ch = SteerChannel(DEFAULT_ORG_ID)
    STEER_CHANNELS["r-empty"] = ch
    try:
        r = client.post("/steer/r-empty/message", json={"text": "   "})
        assert r.status_code == 400
        assert ch.messages == []
    finally:
        STEER_CHANNELS.pop("r-empty", None)
```
- [ ] **Step 2:** run → FAIL (no route).
- [ ] **Step 3:** In `src/qa_agent/server/app.py`, add a request model next to `SteerBody`:
```python
class SteerMessageBody(BaseModel):
    text: str
```
and add the route after the existing `POST /steer/{run_id}` route:
```python
@app.post("/steer/{run_id}/message")
async def steer_message(run_id: str, body: SteerMessageBody, org: str = Depends(current_org)) -> dict:
    """Inject a free-form steering message into a running agent (no gate needed; allowed any
    time the run is live). 404 unknown/foreign run (IDOR), 400 on empty text. The message is
    queued for injection at the agent's next model turn and echoed to the live event stream."""
    ch = STEER_CHANNELS.get(run_id)
    if ch is None or ch.org != org:
        raise HTTPException(status_code=404)
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="empty steering message")
    ch.messages.append(text)
    # Echo to the live stream so connected viewers see the operator's message immediately.
    # Live-only (not persisted to events.jsonl); the agent's reaction is persisted normally.
    entry = _QUEUES.get(run_id)
    if entry is not None:
        entry[1].put_nowait({"type": "steer_message", "text": text})
    return {"ok": True}
```
- [ ] **Step 4:** `../.venv/bin/pytest tests/test_server.py -v` → all pass.
- [ ] **Step 5:** commit `feat(server): POST /steer/{id}/message for free-form steering`.

---

### Task P2-4: tell the agent about operator steering (prompt)

**Files:** Modify `src/qa_agent/prompts.py`. Test: `tests/test_brief_prompt.py` (or a small new assertion).

- [ ] **Step 1: failing test** — add to `tests/test_brief_prompt.py` (it already imports `QA_SYSTEM_PROMPT`; if not, `from qa_agent.prompts import QA_SYSTEM_PROMPT`):
```python
def test_prompt_mentions_operator_steering():
    from qa_agent.prompts import QA_SYSTEM_PROMPT
    p = QA_SYSTEM_PROMPT.lower()
    assert "steering from human operator" in p
    assert "operator" in p
```
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** In `src/qa_agent/prompts.py`, under the `## Stay on-task (anti-drift)` section (around line 95), add a short paragraph:
```
A human operator may inject a message tagged `[Steering from human operator]:` at any
point mid-run. Treat it as high-priority guidance from the person running this test:
re-prioritise or change course to follow it, while still obeying your hard rules above
(never type into the wrong field, never invent results). If it conflicts with the brief,
the operator's live steering wins for how to proceed; record what you did in the report.
```
(Place it as its own short block; keep wording consistent with the file's voice.)
- [ ] **Step 4:** `../.venv/bin/pytest tests/test_brief_prompt.py -v` → pass.
- [ ] **Step 5:** commit `feat(prompts): instruct agent to honor operator steering messages`.

---

### Task P2-5: always-visible steer box in the live view

**Files:** Modify `src/qa_agent/server/static/index.html`. No automated test (verify with `node --check` on the script block).

- [ ] **Step 1:** Read the file; find the run-id variable (`run_id`, declared in `goBtn.onclick`), the `es.onmessage` switch, and where the phase-1 `#steer-panel` lives. Add the steer box adjacent to it.
- [ ] **Step 2:** Add an always-visible steer box near `#steer-panel` (hidden until a run is active is optional; simplest is to show it once a run starts). Markup:
```html
<div id="steer-box" style="display:none;margin-top:8px;">
  <textarea id="steer-input" placeholder="Steer the agent (sent at its next step)…" style="width:100%;"></textarea>
  <button id="steer-send">Send steer</button>
</div>
```
- [ ] **Step 3:** In `es.onmessage`, show the box on `run_started` and hide on `run_finished`; render `steer_message`:
```javascript
if (ev.type === "run_started") { document.getElementById("steer-box").style.display = "block"; }
if (ev.type === "run_finished") { document.getElementById("steer-box").style.display = "none"; }
if (ev.type === "steer_message") { /* append to the log using the file's existing log-append helper */ }
```
Use the file's existing log-append function (find how `message`/`tool` events are rendered) to show `"You → agent: " + ev.text`.
- [ ] **Step 4:** Wire the send button where `run_id` is in scope (next to the phase-1 `sendSteer`):
```javascript
document.getElementById("steer-send").onclick = async () => {
  const ta = document.getElementById("steer-input");
  const text = ta.value.trim();
  if (!text) return;
  await fetch(`/steer/${run_id}/message`, {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({text}),
  });
  ta.value = "";
};
```
Adapt names to the file's conventions.
- [ ] **Step 5:** Verify the script block with `node --check`; commit `feat(ui): always-available steer box in live view`.

---

### Task P2-6: full suite + review

- [ ] `../.venv/bin/pytest -m "not browser" -q` and `-m browser -q` → all pass.
- [ ] Final `code-reviewer` pass over the phase-2 diff (focus: middleware injection correctness, the `get_config` thread_id lookup, IDOR on the new endpoint, no event-shape mismatch).
- [ ] Update `agent/knowledge/hitl-steering.md` (add the free-form middleware mechanism) + `check_links.py` → OK. Commit.

---

## Deferred (named)
- Persist `steer_message` to `events.jsonl` (currently live-only echo).
- `ask_human` tool; `AsyncPostgresSaver` durable pauses; gating navigate/type_text/login.
