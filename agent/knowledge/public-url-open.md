---
name: public-url-open
description: Public URL demo lane open by design; real auth in current_org; authed routes gated by require_user
type: decision
updated: 2026-06-25
---

The **demo lane** is intentionally open by design: anonymous users can `POST /run` and watch
the run via the returned id. This is rate-limited per client IP (soft budget throttle).

Real auth **is now live** ([[auth-tenant-model]]): `current_org()` verifies a Supabase
**ES256** JWT against the project's **JWKS** ([[jwks-es256-not-hs256]]; token from the
`Authorization` header or `access_token` cookie) → returns the user's uid; no/invalid token
falls back to `DEMO_ORG_ID`. Authed-only routes like `GET /runs` are gated with
`require_user()` and return 401 to anonymous callers.

RLS on tables remains v1-incomplete: tables ship RLS-enabled-no-policy; backend enforces
isolation in app via `current_org()`. Per-user RLS policies remain deferred.

Related: [[login-deterministic]], [[auth-tenant-model]]
