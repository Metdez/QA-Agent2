# Status — qa-agent

> Living project status. Update when the current focus or checklist moves.
> Codebase map: [maps/qa-agent.md](maps/qa-agent.md) · Front door: [INDEX.md](INDEX.md).

**Last updated:** 2026-06-25 · **Branch:** `feature/domain-memory`

## Where we are

Core agent is **built and tested** (snapshot→plan→act→verify loop, 11 browser tools,
deterministic login + email-2FA, structured `QAReport`, FastAPI SSE live view).
Persistence is **live** (records/artifacts via Supabase; FS fallback for local/test).
User accounts (Supabase Auth + demo lane) **merged to main**. Current focus: **Domain-Aware
Memory** — feature registry built on `feature/domain-memory` (code complete; Supabase
migration applied). Each run upserts its tested flows into a per-domain registry keyed
`(org_id, host, name)` with status from test-case verdicts. Domains are derived from `runs`
rows (no schema change). Read endpoints (`/domains`, `/domains/{host}/features`) authed-only.

## Deploy state

- Hosting: Railway (`agile-charisma` → `production` → service **QA-Licom-Agent**).
- DB/Auth: Supabase **Licom-ai** (ref `myuhbyjquxutcifhmgja`, us-east-2).
- Deploy steps: `supabase db push` → create private `qa-artifacts` bucket → set Railway
  env (`OPENROUTER`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`)
  → `railway up`. Healthcheck `GET /health`.
- Constraints in play: [[no-multi-worker]], [[playwright-noble-image]], [[ephemeral-fs]],
  [[public-url-open]].

## Open / next

- Manual smoke test vs the live target (human-gated; was MISSION-CONTROL Task 20).
- Deferred work (named, not built) is listed in root `CLAUDE.md` → "Deferred work":
  deploy auth gate, complete SSRF defense, real auth + RLS, horizontal scale,
  service-role isolation, storage retention.

## Design record (history)

- Specs: [../docs/superpowers/specs/](../docs/superpowers/specs/)
- Plans: [../docs/superpowers/plans/](../docs/superpowers/plans/)
- Logs: [../docs/logs/](../docs/logs/)
- Archive (frozen): [../docs/archive/](../docs/archive/) — early idea capture, competitor teardown, superseded handoff docs
