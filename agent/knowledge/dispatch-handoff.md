---
name: dispatch-handoff
description: When dispatching a subagent, hand it the master-space context it needs — it starts blank
type: convention
updated: 2026-06-24
---

A dispatched subagent starts with **no conversation context** — it sees only the
prompt you give it. So when you pick a specialist from the roster, include the
relevant master-space pointers in its prompt: the codebase map section it'll touch
and any knowledge atoms that constrain the work (gotchas, decisions). The subagent
can then read those files itself.

Don't paste whole files into the prompt — give the *paths* (`agent/maps/qa-agent.md`,
`agent/knowledge/<slug>.md`) and a one-line why. That keeps the handoff cheap and
lets the subagent load only what it needs — the same find-it-when-needed principle
the whole `agent/` space runs on.

The roster's "Hand it this context" column already lists the right pointers per
work-type: [../maps/agent-roster.md](../maps/agent-roster.md).

Related: [[run-id-is-thread-id]]
