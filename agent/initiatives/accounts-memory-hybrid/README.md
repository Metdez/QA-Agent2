# Initiative — Accounts · Memory · Hybrid Testing

> **Living context hub — the canonical context for this project's work.**
> Covers the PRD "Persistent Memory, Hybrid Testing & User Accounts." Read these 4
> files (README → PROGRESS → DECISIONS → CONTEXT) to get fully oriented on what we're
> building and exactly where we are — without re-reading the chat history.
> **Keep them current as we go;** they are the working memory of the initiative,
> distinct from the frozen spec/plan docs they link to.

## What we're building

The agent today has no memory between runs — it re-explores everything every time.
This initiative makes it remember per domain, write reusable Playwright scripts for
known features, run those fast/coded instead of re-exploring, and scope all of it to
user accounts.

## Three sub-projects (build order)

| # | Sub-project | What | Status |
|---|-------------|------|--------|
| 1 | **User Accounts** | Supabase-Auth email/password + demo lane; per-user data scoping | **Spec + plan done — building** |
| 2 | Domain-Aware Memory | domain/feature/script tables + domain dashboard + feature registry | Not started (spec after #1 ships) |
| 3 | Hybrid Execution | agent writes Playwright scripts; runner replays known features; new-vs-known routing | Not started (riskiest; de-risk first) |

Order rationale: `user_id` must be in the schema before later tables write rows
(retrofitting tenant columns is a painful migration). Each sub-project gets its own
spec → plan → build cycle.

## The 4 files

- **[README.md](README.md)** — this front door (what & why).
- **[PROGRESS.md](PROGRESS.md)** — where we are; task checklists + dated log.
- **[DECISIONS.md](DECISIONS.md)** — why we chose what (running decision log).
- **[CONTEXT.md](CONTEXT.md)** — how it fits the codebase (seams, files, gotchas, env).

## Canonical docs (frozen per cycle — don't edit casually)

- Spec (Accounts): [../../../docs/superpowers/specs/2026-06-25-user-accounts-design.md](../../../docs/superpowers/specs/2026-06-25-user-accounts-design.md)
- Plan (Accounts): [../../../docs/superpowers/plans/2026-06-25-user-accounts.md](../../../docs/superpowers/plans/2026-06-25-user-accounts.md)
- Master-space front door: [../../INDEX.md](../../INDEX.md)

## Update cadence

- After each plan task: tick it in PROGRESS.md + add a one-line dated log entry.
- When a real decision is made/changed: append to DECISIONS.md (never rewrite history — supersede).
- When a new codebase seam/gotcha is learned: add it to CONTEXT.md.
- When a sub-project's spec/plan is written: link it here and in PROGRESS.md.
