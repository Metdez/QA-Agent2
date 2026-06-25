---
name: hitl-steering
description: Human-in-the-loop steering of live runs via LangGraph interrupt_on; design decisions and invariants
type: decision
updated: 2026-06-25
---

Human steering pauses a live run on risky clicks and waits for an approve/reject
decision before the agent continues.

## Mechanism

`HumanInTheLoopMiddleware` (deepagents native, backed by LangGraph `interrupt_on`)
is installed on the `click` tool only. The `when` predicate delegates to
`guardrails.classify_action` — destructive or outbound clicks pause; safe clicks
run through uninterrupted.

Config flags: `QA_ENABLE_STEERING` (default `True`), `QA_STEER_PAUSE_TTL` (default
`120` s).

## Load-bearing invariant: the stream loop must not return on pause

`runner.stream_events` is a **resume loop** — it must remain one live generator
across a pause. If an interrupt let it return, the `__done__` sentinel in
`app.py`'s `_drive()` would fire, tearing down the SSE channel and making a paused
run appear finished. Resume is:

```python
agent.astream(Command(resume={"decisions": [decision]}), config)
```

## Pause TTL fail-safe

If no human decision arrives within `QA_STEER_PAUSE_TTL`, the default decision is
**reject-and-continue** — the risky click is skipped and the run moves on. This
prevents an abandoned pause from holding the `BrowserSession`, Steel session, and
dispatcher concurrency slot indefinitely. See [[no-multi-worker]].

## Transport

`steering.STEER_CHANNELS` is a per-run in-memory registry (`SteerChannel`: org,
`asyncio.Queue`, `awaiting` bool) — a sibling of `live.LIVE_SESSIONS`.

`POST /steer/{run_id}` is org-scoped and IDOR-guarded (same pattern as `/events`).
It 409s when the run is not currently awaiting a decision. On accept it
**consumes the `awaiting` flag** immediately to prevent two concurrent humans from
double-delivering a decision.

## Fail-closed gate

`make_browser_tools(session, settings, gate_risky_clicks=False)` — the click tool
only bypasses its hard guardrail block when the approval gate is **proven installed**
(parameter defaults to `False`). `build_agent` passes the same boolean that
installs `interrupt_on`, so bypass and gate are always in sync; bypass can never be
`True` without the gate also being active.

## Supabase caveat

Steering events are live-only. A paused run's mid-run events can't be replayed
from `events.jsonl` on Supabase because that file is uploaded whole at finish —
not streamed mid-run. See [[supabase-events-replay]].

## Deferred (named, not built)

- Free-form anytime chat / `ask_human` tool (not just pre-click pauses)
- `AsyncPostgresSaver` for durable pauses that survive a redeploy
- Extending the gate to `navigate`, `type_text`, and `login` tools

Full spec: `docs/superpowers/specs/2026-06-25-hitl-steering-design.md`
Full plan: `docs/superpowers/plans/2026-06-25-hitl-steering.md`
