# Human-in-the-Loop Steering for live QA runs — design

**Date:** 2026-06-25
**Status:** Implemented on `feat/hitl-steering` (final review: ready-to-merge)
**Author:** Zack + Claude, with consults from `ai-engineer` and `architect-reviewer` subagents

> **As-built deltas (do not treat the draft below as literal):**
> - The inbound transport is a `steering.STEER_CHANNELS: dict[str, SteerChannel]`
>   registry (a small class with `org`/`queue`/`awaiting`), not the draft's
>   `_INBOX` tuple-dict in `app.py`. Cleaner, and avoids a `runner → app` import.
> - The fail-closed click gate is wired via `make_browser_tools(..., gate_risky_clicks=)`
>   (default `False`); `build_agent` sets it from the same value that installs
>   `interrupt_on`, so the block-bypass can't be on without the gate (hardens the
>   original §2 reconciliation against a future desync).
> - `POST /steer` consumes the `awaiting` flag on accept (restores on bad input) to
>   prevent two-humans double-delivery.
> - The `edit` decision is **API-only in phase 1** — fully wired in `/steer` +
>   `build_decision` and tested, but the UI exposes only Approve / Reject / Respond.

## Goal

Let a human intervene in a QA run *while it is running* — approve, redirect, or
veto the agent at risk points — through the existing live run view. The user's
framing was "a chatbot to hop in and steer the agent." This spec scopes the
**best-practice phase 1**: native approval gates with steer-at-gates, and
explicitly defers free-form anytime chat.

## Decision summary

Two specialist consults converged independently:

- **Phase 1 = native `interrupt_on` approval gates** on the destructive/outbound
  tools we *already classify* in `guardrails.py`. LangGraph's
  `HumanInTheLoopMiddleware` provides pause/resume for free — no custom
  barge-in engine.
- The real engineering is **refactoring `stream_events()` into a resume loop**
  so an interrupt does not masquerade as run completion.
- **Free-form anytime chat is deferred** — it is a separate, much larger feature
  (mid-graph injection at arbitrary wall-clock moments), and the
  `approve / edit / reject / respond` decisions cover ~80% of real "steering."
- A **pause TTL is non-negotiable** — a paused run pins a billed Steel session,
  a BrowserSession, and a concurrency slot; without a timeout, abandoned pauses
  deadlock the single-worker service.

## Scope

**In (phase 1):**

1. Pause a run when the agent attempts a **destructive or outbound `click`**
   (reuse `guardrails.classify_action`). Safe clicks never pause.
2. Surface the pending action to the live view; the human chooses
   **Approve / Edit / Reject (+note) / Respond (+free-form guidance)**.
3. Resume the run with the decision.
4. **Pause TTL**: auto-resolve after N seconds (default: reject-with-note,
   fail-safe) so an abandoned pause cannot pin resources.
5. New persisted event types so reconnect/multi-tab derive pause state from the
   event stream, not from new shared state.

**Out (deferred, named — do not build):**

- Free-form anytime barge-in chat (custom mid-graph injection engine).
- An `ask_human` tool (trivial later add on the same plumbing).
- Durable pauses across redeploy (`AsyncPostgresSaver` on Supabase — clean
  seam in `agent.py`, tied to "how long might a human leave a run paused").
- Supabase reconnect-to-paused-run replay — steering is **live-only until
  finish** on Supabase (events.jsonl uploads whole at finish). Document, don't fix.
- Two-humans presence/locking — last-writer-wins is acceptable for an internal
  single-worker tool.

## Architecture

The feature touches five existing files and adds no new modules. It reuses the
established in-memory-dict-keyed-by-`run_id` idiom (`_QUEUES`, `LIVE_SESSIONS`)
and the load-bearing `run_id == thread_id == queue-key == artifact-dir`
identity — neither is changed.

### 1. Gating — `agent.py`

Wire `interrupt_on` into `create_deep_agent`:

```
interrupt_on = {
  "click": InterruptOnConfig(
    allowed_decisions=["approve", "edit", "reject", "respond"],
    when=lambda req: classify_action(req.tool_call["args"].get("description", "")) != "safe",
    description=<redacted formatter>,   # see Creds below
  )
}
```

- `when` fires the interrupt **only** for destructive/outbound clicks, reusing
  the existing classifier. Safe clicks run without pausing.
- Gated behind a `Settings` flag (`enable_steering`, default on) so tests and
  existing flows are unaffected when off.

### 2. Reconcile with the existing guardrail — `browser/tools.py`

Today a destructive/outbound click is **hard-blocked** in `click()` via
`is_allowed()` unless `allow_destructive`/`allow_outbound` is set. The steering
gate turns that hard block into a **human approval gate**:

- When `enable_steering` is **on**: the interrupt fires at the agent layer
  (`after_model`, *before* the tool runs), so by the time `click()` executes the
  human has already approved/edited. The in-tool `is_allowed` hard block must be
  **skipped for gated categories** when steering is on — otherwise an
  approved destructive click would still be blocked.
- When `enable_steering` is **off**: today's behavior is unchanged (hard block
  per `allow_*` flags).

This is strictly better than today: instead of silently skipping a risky click,
the agent asks a human.

### 3. Resume loop — `runner.py` `stream_events()`

The current single-pass `async for ev in agent.astream(...)` becomes a loop, so
an interrupt is caught and the run continues **inside the same generator**
(critical: the `__done__` sentinel in `_drive()` must only fire at true
completion — otherwise `/events` tears down the live channel and the run *looks*
finished).

```
config = {"configurable": {"thread_id": thread_id}}
agent_input = first_input
while True:
    interrupted = False
    async for chunk in agent.astream(agent_input, config, stream_mode="updates"):
        if "__interrupt__" in chunk:
            interrupted = True
            hitl = chunk["__interrupt__"][0].value         # HITLRequest
            yield {"type": "awaiting_input", "action": <redacted summary>,
                   "allowed_decisions": [...]}
            break
        # else: map chunk → message/tool events exactly as today, and yield
    if not interrupted:
        break                                              # natural completion
    decision = await _await_decision(thread_id, hitl)      # TTL-bounded
    yield {"type": "resumed", "decision": decision["type"]}
    agent_input = Command(resume={"decisions": [decision]})
```

`_await_decision` reads the per-run inbox queue under a timeout (see §5). It
returns one decision dict per gated tool call (phase 1: always one click).

### 4. Inbound channel — `server/app.py`

- `_INBOX: dict[str, tuple[str, asyncio.Queue]]` beside `_QUEUES` (same
  single-worker in-memory idiom, same org/IDOR pattern).
- `POST /steer/{run_id}` — org-scoped via `current_org()`, IDOR-guarded
  identically to `/events` and `/live`. Body:
  `{"decision": "approve"|"edit"|"reject"|"respond", "message"?: str, "edited_args"?: {...}}`.
  Maps to the LangGraph decision shape:
  - approve → `{"type":"approve"}`
  - edit    → `{"type":"edit","edited_action":{"name":"click","args":edited_args}}`
  - reject  → `{"type":"reject","message":message}`
  - respond → `{"type":"respond","message":message}`
  - `put_nowait` onto the run's inbox queue.
  - **409** if the run is not currently awaiting input (guards against
    two-humans / late clicks; first decision wins).
- The runner registers/unregisters the inbox queue for the run (mirroring how
  `LIVE_SESSIONS` is populated/popped in `run_qa`).

### 5. Pause TTL — `runner.py`

`_await_decision` wraps the inbox read and returns `(decision, timed_out)`; the
generator (`stream_events`) is responsible for emitting `steer_timeout` so all
event emission stays on the one `_emit`/yield path:

```
# helper (pure await, no yield):
async def _await_decision(inbox, ttl) -> tuple[dict, bool]:
    try:
        return await asyncio.wait_for(inbox.get(), timeout=ttl), False
    except asyncio.TimeoutError:
        return ({"type": "reject",
                 "message": "No human response within the pause window; "
                            "skipped for safety. Continue the run."}, True)

# in the resume loop, after awaiting:
decision, timed_out = await _await_decision(inbox, settings.steer_pause_ttl)
if timed_out:
    yield {"type": "steer_timeout", "default_decision": "reject"}
```

- Default `steer_pause_ttl` ≈ 120s, **shorter than Steel's own session
  idle-timeout** so we tear down cleanly rather than hitting a dead CDP socket
  on resume.
- Fail-safe default = **reject the gated action** (don't do the dangerous thing)
  and let the run continue to completion, which frees the Semaphore slot,
  BrowserSession, and Steel session on a bound.

### 6. Events (persisted via `_emit`)

New first-class event types — they flow through `events.jsonl`, so reconnect and
multi-tab derive "is this run waiting on me" from the stream, not from inbox state:

| Event | Payload | Meaning |
|-------|---------|---------|
| `awaiting_input` | `{action, allowed_decisions}` | run paused at a gate |
| `resumed` | `{decision}` | human (or default) resolved the gate |
| `steer_timeout` | `{default_decision}` | TTL elapsed; default applied |

### 7. Creds redaction

The approval payload could echo arguments. Phase 1 only gates `click`, but the
action summary is routed through `secrets.redact()` before it is emitted, so
`type_text`/`login` args (if gated later) never surface in the event stream.

### 8. UI — `server/static/index.html`

In the live run view, on an `awaiting_input` event: render a panel with the
pending action summary + buttons **Approve / Reject / Edit / Respond (textarea)**
→ `POST /steer/{run_id}`. Clear the panel on `resumed`/`steer_timeout`. State is
derived purely from the event stream (no separate polling).

## Config

- `QA_ENABLE_STEERING` (bool, default `true`) — gates the `interrupt_on` wiring.
- `QA_STEER_PAUSE_TTL` (seconds, default `120`).

## Error handling & edge cases

- **Interrupt masquerading as completion** — prevented by the same-generator
  resume loop (§3).
- **Zombie paused run** — bounded by the TTL (§5); the fail-safe default lets the
  run finish and release resources.
- **Reconnect to a paused run** — live: the queue was drained, so the client sees
  nothing until resume; replay rebuilds prior context from `events.jsonl`
  (local store) including the `awaiting_input` event. On Supabase, paused runs
  can't replay (events.jsonl only exists post-finish) — accepted, live-only.
- **`/events` pops the queue on first disconnect** — pre-existing fragility;
  steering does not fix it and must not try to.
- **Two humans / late decision** — `POST /steer` returns 409 when the run is not
  awaiting input; first decision wins.
- **Steering off / tests** — `enable_steering=false` preserves today's behavior;
  no interrupt ever fires.

## Testing

- **Unit (no browser):**
  - `when` predicate: destructive/outbound → pause, safe → no pause.
  - `stream_events` resume loop: a mock agent that yields one `__interrupt__`
    then completes on `Command(resume=...)`; assert `awaiting_input` →
    `resumed` → completion, and `__done__` fires once at the end only.
  - `POST /steer`: IDOR guard, decision-shape mapping, 409 when not awaiting.
  - TTL: timeout → default reject decision emitted.
- **Browser (`-m browser`):** a fixture page with a destructive button → run
  pauses → `POST /steer` approve → click executes and run continues.

## Risks (carried from consults)

1. **Single `astream` can't resume in place** → the resume-loop refactor (§3) is
   the core work; prove it behind the flag with one gated tool before UI.
2. **Paused run pins resources** → TTL (§5), non-negotiable, ships with phase 1.
3. **No inbound transport (SSE one-way)** → `POST /steer` + reuse the outbound
   queue for `awaiting_input` (no new transport, no WebSocket).

## Affected files

- `src/qa_agent/agent.py` — wire `interrupt_on`.
- `src/qa_agent/browser/tools.py` — reconcile hard-block vs gate.
- `src/qa_agent/runner.py` — resume loop, inbox registration, TTL.
- `src/qa_agent/server/app.py` — `_INBOX`, `POST /steer/{run_id}`.
- `src/qa_agent/server/static/index.html` — steering panel.
- `src/qa_agent/config.py` — `enable_steering`, `steer_pause_ttl`.

## Deferred work (named, not built)

- Free-form anytime barge-in chat.
- `ask_human` tool.
- `AsyncPostgresSaver` for durable pauses across redeploy.
- Supabase replay of paused runs.
- Two-humans presence/locking.
