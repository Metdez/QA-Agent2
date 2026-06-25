# Map — Agent roster (when to dispatch which specialist)

> **Before non-trivial or specialist work, check here.** Pick the matching
> subagent, then hand it the linked context (that's the rule: [[dispatch-handoff]]).
> Codebase map: [qa-agent.md](qa-agent.md) · Front door: [../INDEX.md](../INDEX.md).
>
> 154 generic agents are installed under `.claude/agents/`; this table curates the
> ones that fit **this** repo's work. For anything not listed, the work is probably
> general enough to do inline (or browse `.claude/agents/`).

## Dispatch table

| When the work is… | Dispatch (`subagent_type`) | Hand it this context |
|---|---|---|
| Core Python — config, secrets, guardrails, inbox, context_store | `python-pro` | [qa-agent.md](qa-agent.md), the touched module's row |
| FastAPI routes / SSE live view (`server/app.py`) | `fastapi-developer` | [qa-agent.md](qa-agent.md#request-lifecycle), [[no-multi-worker]], [[run-id-is-thread-id]] |
| Runner / orchestration / dispatcher | `backend-developer` | [[finally-publish-order]], [[run-id-is-thread-id]], [[ephemeral-fs]] |
| DeepAgents graph / model wiring (`agent.py`, `model.py`) | `ai-engineer` | [qa-agent.md](qa-agent.md), DeepAgents skills (see CLAUDE.md) |
| LLM-system architecture (RAG, serving, multi-model design) | `llm-architect` | [qa-agent.md](qa-agent.md) |
| The agent's system prompt (`prompts.py`) | `prompt-engineer` | [qa-agent.md](qa-agent.md), [[login-deterministic]] |
| Browser tools / Playwright (`browser/*`) + browser tests | `test-automator` | [qa-agent.md](qa-agent.md#snapshot--ref-system), [[login-deterministic]] |
| Exercising a real UI / dogfooding the live view | `ui-ux-tester` | [qa-agent.md](qa-agent.md) |
| Test strategy / coverage / QA plan (also the product domain) | `qa-expert` | [qa-agent.md](qa-agent.md#tests) |
| A bug, test failure, or regression (diagnose first) | `debugger` | [[finally-publish-order]] + the failing area's map row |
| Errors correlated across modules / logs | `error-detective` | [qa-agent.md](qa-agent.md), [[finally-publish-order]] |
| Supabase Postgres / `store/` / migrations | `postgres-pro` | [[supabase-events-replay]], [[ephemeral-fs]] |
| Railway deploy / env / healthcheck | `deployment-engineer` | [status.md](../status.md), [[playwright-noble-image]], [[no-multi-worker]], [[ephemeral-fs]] |
| Docker image / Playwright base image | `docker-expert` | [[playwright-noble-image]] |
| Security review — SSRF, auth seam, secrets | `security-auditor` | [[public-url-open]], [[login-deterministic]] |
| Building security controls (gate, RLS, egress) | `security-engineer` | [[public-url-open]] |
| Dependency audit / version pins (`requirements.txt`) | `dependency-manager` | [[playwright-noble-image]] |
| Refactor / cleanup (pair with ponytail) | `refactoring-specialist` | the touched module's map row |
| Pre-merge code review | `code-reviewer` | the diff + relevant atoms |
| Docs / the master space itself | `documentation-engineer` | [../INDEX.md](../INDEX.md), this repo's CLAUDE.md protocol |

## Notes

- **Process first, then specialist.** For a bug: `debugger` (or the systematic-debugging
  skill) before a domain agent. For a feature: brainstorm/plan before building.
- **Parallel independent work** → dispatch multiple in one message (see the
  dispatching-parallel-agents skill).
- When you finish work a specialist would have wanted context for and it wasn't here,
  add it: new atom + INDEX line, and add a row here if a new work-type emerged.
