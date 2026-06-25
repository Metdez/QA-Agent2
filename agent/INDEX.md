# Agent Index — qa-agent master space

> **Front door. Read this first, every session.** It routes you to the codebase
> map, known decisions/gotchas, and the design record so you don't re-discover
> what's already known. How to read/write/maintain this space: root `CLAUDE.md`
> → "Agent master space". Navigation only — no content lives here.

## Maps — where code lives

- [maps/qa-agent.md](maps/qa-agent.md) — this codebase: lifecycle, module index, snapshot/ref system, artifacts
- [maps/agent-roster.md](maps/agent-roster.md) — which specialist subagent to dispatch for which work, + the context to hand it

## Status

- [status.md](status.md) — living project status, deploy state, open work

## Initiatives — active multi-sub-project work

- [initiatives/accounts-memory-hybrid/README.md](initiatives/accounts-memory-hybrid/README.md) — Accounts · Memory · Hybrid testing: living context hub (README/PROGRESS/DECISIONS/CONTEXT), updated as we build

## Knowledge — decisions, gotchas, lessons, conventions

| Atom | Type | What |
|------|------|------|
| [run-id-is-thread-id](knowledge/run-id-is-thread-id.md) | convention | one run_id == thread_id == queue key == store key == artifact dir |
| [no-multi-worker](knowledge/no-multi-worker.md) | decision | workers=1; live state in in-process `_QUEUES` |
| [supabase-events-replay](knowledge/supabase-events-replay.md) | gotcha | events.jsonl uploaded whole at finish; `append_event` no-op on Supabase |
| [report-upload-race](knowledge/report-upload-race.md) | gotcha | report images missing = publish report.html BEFORE run_finished; fallback can't embed |
| [ephemeral-fs](knowledge/ephemeral-fs.md) | gotcha | `.runs/` wiped on redeploy; records/artifacts survive via Supabase |
| [playwright-noble-image](knowledge/playwright-noble-image.md) | gotcha | base image must be noble/py3.12; jammy's 3.10 breaks deepagents |
| [login-deterministic](knowledge/login-deterministic.md) | decision | login is Python state machine; creds/OTP never sent to the LLM |
| [auth-state-from-page-truth](knowledge/auth-state-from-page-truth.md) | gotcha | "authed?" comes from the live page, never the login routine's self-report string |
| [steel-player-is-live-not-recording](knowledge/steel-player-is-live-not-recording.md) | gotcha | Steel `/player` is a live viewer (dead post-run); report records via screenshot-poll + bundled-ffmpeg webm |
| [tools-survive-closed-page](knowledge/tools-survive-closed-page.md) | gotcha | page-touching tools return "session ended" on a closed page, never raise — else the run aborts with an empty report |
| [public-url-open](knowledge/public-url-open.md) | decision | public URL demo lane open by design; real auth in current_org; authed routes gated by require_user |
| [auth-tenant-model](knowledge/auth-tenant-model.md) | decision | one user = one tenant; current_org verifies Supabase JWT (header/cookie) or demo fallback; require_user gates /runs |
| [jwks-es256-not-hs256](knowledge/jwks-es256-not-hs256.md) | gotcha | hosted Supabase signs ES256 — verify via JWKS, not HS256 shared secret; only SUPABASE_URL needed |
| [finally-publish-order](knowledge/finally-publish-order.md) | lesson | runner persists in `finally`; emits `run_finished` before events.jsonl |
| [dispatch-handoff](knowledge/dispatch-handoff.md) | convention | hand a dispatched subagent the master-space paths it needs — it starts blank |
| [hitl-steering](knowledge/hitl-steering.md) | decision | HITL steering — Phase 1: approval gates (interrupt_on); Phase 2: always-available free-form steering (SteerInjectionMiddleware) |
| [5xx-attribution-feature-vs-navigation](knowledge/5xx-attribution-feature-vs-navigation.md) | decision | a 5xx is a defect only when feature-driven; a 5xx from raw navigate() to a deep URL is a navigation artifact, not a Fail |
| [feature-registry](knowledge/feature-registry.md) | convention | runs upsert tested flows into a per-domain feature registry; domains derived from runs; read-only endpoints authed-only |
| [recording-exceeds-bucket-size-limit](knowledge/recording-exceeds-bucket-size-limit.md) | gotcha | empty player in report = rrweb upload 413'd on the Supabase bucket file_size_limit; raise cap + backfill, gzip is the durable fix |

## Design record (history) → docs/

- Specs: [../docs/superpowers/specs/](../docs/superpowers/specs/) · Plans: [../docs/superpowers/plans/](../docs/superpowers/plans/) · Logs: [../docs/logs/](../docs/logs/) · Archive: [../docs/archive/](../docs/archive/)
