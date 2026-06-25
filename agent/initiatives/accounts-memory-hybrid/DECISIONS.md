# Decisions

> Running decision log for the initiative. Append, don't rewrite — if a decision
> changes, add a new dated entry that supersedes the old one and note which. Each
> entry: the call, the why, and any ceiling/upgrade path.

## D1 — Build order: Accounts → Memory → Hybrid (2026-06-25)
`user_id` must exist in the schema before Memory/Hybrid write rows; retrofitting a
tenant column later is a painful migration. Accounts is also the most self-contained
and the auth seam is half-built. Hybrid is biggest + riskiest, so it goes last.

## D2 — Stay on Supabase; do **not** add SurrealDB (2026-06-25)
Data is plainly relational (User→Domain→Feature→Script→Run). Supabase Auth gives
email/password + forgot-password for free, and Postgres + Storage + RLS seams already
exist in code. SurrealDB's multi-model/graph/vector/edge pitch solves problems we
don't have here; a second database is cost for zero benefit on this workload.

## D3 — Demo lane stays open (2026-06-25)
Zack's call. Anonymous visitors can run + watch one test (rate-limited); history and
memory require login. Keeps the current open-access demo value and gives a natural
upsell. Backward-compatible: the old fixed default org becomes the demo tenant.
(Supersedes the earlier "gate everything" recommendation.)

## D4 — Tenant model: one user = one tenant, reuse `org_id` = auth uid (2026-06-25)
No schema rename, no custom `users` table — Supabase `auth.users` IS the `User`
entity. Every existing `org_id`-scoped table/endpoint keeps working; the value
flowing through `current_org()` just becomes a real uid. Teams stay out of scope;
when they come, a real org layer sits above the user.

## D5 — JWT verification: local HS256 via `SUPABASE_JWT_SECRET` — SUPERSEDED by D12 (2026-06-25)
Was: local HS256 verify, justified by the LOCAL `config.toml` having `signing_keys_path`
commented. **Wrong for the hosted project.** See D12.

## D12 — JWT verification: JWKS / ES256 (asymmetric) — supersedes D5 (2026-06-25)
**Reality check during T8 access work:** the hosted Supabase project (`Licom-ai`, created
2026-06-24) signs tokens with **ES256** — its signing keys are `ES256 in_use` + `HS256
previously_used`, and the JWKS publishes an EC/ES256 key. So live access tokens are ES256;
HS256-secret verification would reject every real token → every authed user silently
demoted to demo. Fix: `verify_supabase_token` verifies via **JWKS** (PyJWT `PyJWKClient`
against `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`), `algorithms=["ES256"]`,
`audience="authenticated"`. Needs `cryptography` (present, 49.0.0). **`SUPABASE_JWT_SECRET`
is no longer needed** — verification keys come from the public JWKS; the only required
config is `SUPABASE_URL` (already set). One fewer secret in `.env`/Railway. Fail-closed to
demo on any JWKS/network/verify error.

## D6 — RLS stance unchanged for v1: app-layer enforcement (2026-06-25)
Tables stay RLS-on / no-policy; backend holds the service-role key and isolates by
`org_id` via the now-real `current_org()`. Sound because the uid comes from a verified
JWT. Per-user RLS policies remain named deferred work (defense-in-depth).

## D7 — `require_user` compares `org == DEMO_ORG_ID` (no separate anonymous flag) (2026-06-25)
Simpler than threading a flag through; same behavior. Gating `/runs` with it changes
that route's contract (anonymous → 401), so the existing anonymous `/runs` tests are
updated to authenticate rather than silently broken.

## D8 — Anon key reaches the SPA via a `/config` endpoint, not hard-coded (2026-06-25)
The static file shouldn't embed keys; `GET /config` returns only the public
`supabase_url` + `supabase_anon_key` (never the service-role/JWT secret).

## D9 — Execution mode: subagent-driven (2026-06-25)
Zack's pick. Fresh implementer subagent per plan task + two-stage review (spec
compliance, then code quality) before each task is marked done. Continuous execution
(no check-in between tasks). Mechanical tasks use a cheap model; integration/judgment
tasks a standard model; final review the most capable.

## D11 — Auth transport: cookie fallback for browser-native GETs (2026-06-25)
**Gap found in T7 code review:** the spec assumed bearer-token-in-`Authorization`-header
everywhere, but `/events` (EventSource), `/live` (`<img src>` MJPEG), and `/report`
(iframe `src`) are loaded by browser primitives that cannot send headers. Result: an
authed user's run registers under their uid but those GETs arrive tokenless → resolve to
the demo org → IDOR guard returns "unknown run" / 404. Authed runs were unwatchable.
**Fix (root cause, one place):** `current_org()` also reads the access token from a
cookie when the header is absent. Frontend syncs the Supabase access token into a cookie
(`SameSite=Lax`, `path=/`, `Secure` when https) on `onAuthStateChange` (incl. token
refresh) and clears it on logout. Then fetch + EventSource + img + iframe all carry it.
Not a new exposure class (token already lives in JS-readable localStorage). Also: `/steer`
fetches must attach `authHeaders()` (they're real fetches, so the header works there).

## D10 — Hybrid script-gen approach: TBD (lead identified) (2026-06-25)
A `playwright/` clone at the project root ships Playwright's official plan/generate/heal
agents (see CONTEXT.md). They emit stable locators via the Playwright MCP — directly
solving the ephemeral-ref problem. **Lead, not yet decided:** adopt this trio vs extend
our DeepAgents loop. Decide in the sub-project-3 de-risk spike before its spec.

## D13 — Memory: domains derived from runs; features table keyed (org_id,host,name) (2026-06-25)
Domain-Aware Memory (sub-project 2). The registry is a `features` table keyed `(org_id,
host, name)` with status from test-case verdicts (passing/failing/blocked; Skipped not
logged). Each run upserts in `finally` via `_log_features()` — best-effort, never breaks
a run. Domains are **derived** by grouping the org's `runs` rows by `normalize_host(url)`
— NO `runs` table change; only `features` is new. Read endpoints authed-only. This lays
the foundation for sub-project 3 (Hybrid Execution): new-vs-known routing over the registry.
