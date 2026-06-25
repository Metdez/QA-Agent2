---
name: auth-tenant-model
description: One user = one tenant; current_org verifies a Supabase JWT (header or cookie) or falls back to demo org; require_user gates authed routes
type: decision
updated: 2026-06-25
---

User accounts (Supabase Auth, email/password) with a public demo lane.

**Tenant model:** one user = one tenant. `org_id` IS the Supabase Auth user id
(`auth.users.id`) — no custom users table; `auth.users` is the User entity. Every
existing `org_id`-scoped table/endpoint kept working; the value flowing through
`current_org()` is just a real uid now instead of the fixed constant.

**`current_org()`** verifies a Supabase access token — **ES256, against the project's
JWKS** (PyJWT `PyJWKClient` at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`; the hosted
project signs ES256, not HS256 → no shared secret, only `SUPABASE_URL` needed, plus the
`cryptography` lib) — from the `Authorization` header OR an `access_token` cookie →
returns the uid; no/invalid token → `DEMO_ORG_ID` (the repurposed old `DEFAULT_ORG_ID`).
Verified end-to-end against a real ES256 token (see [[jwks-es256-not-hs256]]). The cookie
path is required because browser-native GETs (EventSource `/events`, `<img>` `/live`,
iframe `/report`) cannot send an `Authorization` header.

**`require_user()`** gates authed-only routes — `GET /runs` 401s anonymous callers.

**Demo lane** stays open ([[public-url-open]]): anonymous `POST /run` is allowed but
rate-limited per client IP by an in-process limiter (sound under [[no-multi-worker]];
trusts the rightmost X-Forwarded-For hop, not the spoofable leftmost). It's a soft
budget throttle, not a security boundary.

**RLS** unchanged for v1: tables stay RLS-on/no-policy; backend enforces isolation in
app via the verified `current_org()`. Per-user RLS policies remain deferred work.

Related: [[public-url-open]], [[no-multi-worker]], [[login-deterministic]]
