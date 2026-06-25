---
name: hitl-steering
description: Human-in-the-loop steering — Phase 1 approval gates (interrupt_on) and Phase 2 always-available free-form steering (SteerInjectionMiddleware)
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

## Phase 2 — free-form steering (always-available)

An operator can send guidance to a running agent at **any time**, not only at
approval gates. No interrupt or pause/resume is involved.

**Mechanism:** `SteerInjectionMiddleware` (`src/qa_agent/steer_middleware.py`),
an `AgentMiddleware` whose `abefore_model` hook drains `SteerChannel.messages`
before each model call and returns:

```python
{"messages": [HumanMessage("[Steering from human operator]: …")]}
```

The `add_messages` reducer appends this to graph state, so the next model turn
sees the operator's text as high-priority guidance (system prompt block: "Live
operator steering"). Latency is one tool cycle (~near-real-time).

**thread_id resolution:** `langgraph.config.get_config()` inside `abefore_model`
— raises `RuntimeError` outside a graph run, caught as a no-op.

**Transport:** reuses `STEER_CHANNELS`. Free-form messages use `SteerChannel.messages`
(a plain list, single-event-loop safe), distinct from the gate-decision `queue`
used by Phase 1.

**Endpoint:** `POST /steer/{run_id}/message` — IDOR-guarded, 404 unknown/foreign
run, 400 on empty text, allowed any time the run is live. Echoes a `steer_message`
event to the live SSE stream (live-only; not persisted to `events.jsonl` — named
deferred). See [[supabase-events-replay]].

**Gate-pause caveat:** while paused at a Phase 1 approval gate `abefore_model`
doesn't fire, so a free-form message queued during a pause applies after the gate
resolves.

Full plan: `docs/superpowers/plans/2026-06-25-hitl-steering-freeform.md`

## Deferred (named, not built)

- `steer_message` event persistence to `events.jsonl` / Supabase
- `AsyncPostgresSaver` for durable pauses that survive a redeploy
- Extending the Phase 1 gate to `navigate`, `type_text`, and `login` tools

Full spec: `docs/superpowers/specs/2026-06-25-hitl-steering-design.md`
Full plan (Phase 1): `docs/superpowers/plans/2026-06-25-hitl-steering.md`
