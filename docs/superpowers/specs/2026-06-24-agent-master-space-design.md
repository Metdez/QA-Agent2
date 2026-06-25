# Agent Master Space — Design

**Date:** 2026-06-24 · **Status:** approved, building

## Problem

Three pains, scoped to **this repo only** (qa-agent):
1. Agents waste time re-discovering the codebase every session.
2. Lessons / decisions / gotchas get lost between sessions.
3. The existing meta-files (MISSION-CONTROL, FRONTEND-MAP, scattered docs, stray
   files) are sprawling and inconsistent — and already drifting (MISSION-CONTROL
   links to `AGENTS.md` and `BACKEND-MAP.md` that no longer exist).

Non-goals: multi-repo reuse, any automation/tooling beyond a single link-checker,
self-rewriting engines. "Living" is achieved by **protocol**, not code.

## Approach (chosen: B)

A dedicated, visible top-level `agent/` directory is the agent's brain. `docs/`
keeps its existing role as the human-authored historical design record. A single
router (`agent/INDEX.md`) is the one front door and links into both trees.

**Hard ownership rule (prevents two-tree drift):**
- `agent/` = operational knowledge to act correctly *now* — maps, gotchas,
  decisions, current status. Living, updated constantly.
- `docs/` = historical design record — specs, plans, logs. Append-mostly,
  written by the planning workflows.
- An agent always starts at `agent/INDEX.md` and is routed from there; it never
  guesses which tree.

## Layout

```
agent/
  INDEX.md              # THE ROUTER — read first every session. Navigation only, no content.
  maps/qa-agent.md      # the one codebase map (split if it grows past the size rule)
  knowledge/<slug>.md   # atomic files, one topic each
  status.md             # living project status / checklist / run log  (← MISSION-CONTROL.md)

docs/                   # unchanged role
  superpowers/specs/    # design docs
  superpowers/plans/    # implementation plans
  logs/                 # session/run logs
  archive/              # parked source-of-intent + research (new)
```

## File formats

**Router `agent/INDEX.md`** — one line per entry, grouped: Maps, Knowledge,
Design record (links into `docs/`). Description on each line so an agent loads
only what's relevant.

**Knowledge atom `agent/knowledge/<slug>.md`** — frontmatter then body:
```
---
name: <slug>
description: <one line — used to decide relevance from INDEX>
type: decision | lesson | gotcha | convention | preference | reference
updated: YYYY-MM-DD
---
<the non-obvious fact, concise>

Related: [[other-slug]], [[another-slug]]
```

**Map `agent/maps/qa-agent.md`** — overview + dir tree + section-per-area with
`file:line`-style pointers. Answers "where do I go to change X."

**Interlinking:** `[[slug]]` wikilinks between atoms; relative markdown links for
maps/docs. Every atom links to ≥1 related node.

## Living rules (the self-maintenance protocol)

- New durable+non-obvious thing → new atom + one INDEX line.
- Atom covers 2+ topics or exceeds ~150 lines → split, relink, update INDEX.
- Fact changed → edit + bump `updated:`; obsolete → delete file AND its INDEX line.
- Never leave a router pointing at a deleted file.
- Don't record what code/git already says, one-off conversation detail, or secrets.

These rules live in a `## Agent master space` section added to `CLAUDE.md` (the
file every agent auto-reads). That is the entire "self-updating" mechanism — no
hooks, no scripts.

## Migration

| Existing | Action |
|---|---|
| `MISSION-CONTROL.md` | → `agent/status.md` (cleaned; drop dead links) |
| `FRONTEND-MAP.md` | delete (external app, stale) |
| `Test.md` | delete (throwaway run brief) |
| `IDea/` | → `docs/archive/idea/` |
| `Canary (runcanary.ai) … Teardown.md` | → `docs/archive/` |
| `docs/COMPLETED-*`, `REMAINING-*` | leave; link from INDEX as design record |
| `data/master_context.md`, `prompts/`, `README.md`, `QUICKSTART.md` | leave |

## Seed knowledge atoms (from already-documented, non-obvious facts)

- `run-id-is-thread-id` (convention) — run_id == thread_id == queue key == store key == artifact dir
- `no-multi-worker` (decision) — workers=1; live state in in-process `_QUEUES`
- `supabase-events-replay` (gotcha) — events.jsonl uploaded whole at finish; `append_event` no-op on Supabase
- `ephemeral-fs` (gotcha) — `.runs/` wiped on redeploy; records/artifacts survive via Supabase
- `playwright-noble-image` (gotcha) — base image must be noble/py3.12; jammy's 3.10 breaks deepagents
- `login-deterministic` (decision) — login is a Python state machine; creds/OTP never sent to the LLM
- `public-url-open` (decision/accepted-risk) — public URL has no auth gate by explicit decision; seam exists
- `finally-publish-order` (lesson) — runner persists in `finally`; emits `run_finished` before publishing events.jsonl

## Verification

`agent/check_links.py` — parses `INDEX.md` + every atom, asserts each markdown
link and `[[wikilink]]` resolves to an existing file. Run after building and
after any future edit. This is the guard against the exact dead-link drift found
in MISSION-CONTROL.
```
PYTHONPATH=src ../.venv/bin/python agent/check_links.py   # or just: python3 agent/check_links.py
```
