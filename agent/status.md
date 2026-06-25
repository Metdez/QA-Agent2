# Status — qa-agent

> Living project status. Update when the current focus or checklist moves.
> Codebase map: [maps/qa-agent.md](maps/qa-agent.md) · Front door: [INDEX.md](INDEX.md).

**Last updated:** 2026-06-25 · **Branch:** `feature/user-accounts`

## Where we are

Core agent is **built and tested** (snapshot→plan→act→verify loop, 11 browser tools,
deterministic login + email-2FA, structured `QAReport`, FastAPI SSE live view).
Persistence is **live** (records/artifacts via Supabase; FS fallback for local/test).
Current focus: **User accounts** — Supabase Auth + demo lane built on `feature/user-accounts`
(code complete; live verification + dashboard/Railway env config pending). `current_org()`
now verifies a Supabase JWT (header or cookie) or falls back to demo; `require_user()`
gates authed routes; anonymous `POST /run` stays open, rate-limited per IP.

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
