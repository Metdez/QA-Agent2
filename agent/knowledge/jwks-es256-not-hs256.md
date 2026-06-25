---
name: jwks-es256-not-hs256
description: The hosted Supabase project signs JWTs with ES256 (asymmetric) — verify via JWKS, NOT HS256 shared secret
type: gotcha
updated: 2026-06-25
---

The hosted Supabase project (`Licom-ai`, ref `myuhbyjquxutcifhmgja`, created 2026-06-24)
signs access tokens with **ES256 (asymmetric)**. Its signing keys are `ES256 in_use` +
`HS256 previously_used`, and the JWKS publishes an EC/ES256 key. New Supabase projects
default to asymmetric JWT signing keys.

**Trap:** verifying with the legacy **HS256 shared secret** (`SUPABASE_JWT_SECRET`) rejects
every real token → every authenticated user silently falls back to the demo tenant, with no
error. The whole auth gate appears to "work" in unit tests (which mint their own HS256
tokens) but fails against the live project.

**Correct verification:** PyJWT `PyJWKClient` against
`{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, `algorithms=["ES256"]`,
`audience="authenticated"`, fail-closed to demo on any error. Needs the `cryptography` lib.
**No shared secret** — only `SUPABASE_URL` is required config; one fewer secret in
`.env`/Railway.

How to check which a project uses:
`curl https://<ref>.supabase.co/auth/v1/.well-known/jwks.json` — non-empty EC/RSA keys =
asymmetric (ES256/RS256). Or Management API
`GET /v1/projects/<ref>/config/auth/signing-keys` → the `in_use` key's `algorithm`.

Verified end-to-end 2026-06-25: admin-created a confirmed user → password grant → real
ES256 token → local `/runs` returned 200 (JWKS path) and 401 for anon/garbage.

Related: [[auth-tenant-model]], [[public-url-open]]
