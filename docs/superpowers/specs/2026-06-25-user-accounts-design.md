# Design — User Accounts

**Date:** 2026-06-25 · **Status:** Approved (design) · **Owner:** Zack

Sub-project **1 of 3** from the "Persistent Memory, Hybrid Testing & User Accounts"
PRD. The other two — Domain-Aware Memory and Hybrid Test Execution — get their own
spec → plan → build cycles and are **out of scope here**. Build order is
Accounts → Memory → Hybrid, because `user_id` must be in the schema before later
tables write rows (retrofitting tenant columns is a painful migration).

## Goal

Add email/password accounts (signup, login, forgot-password) so a user's runs,
context, and (future) memory are scoped to their account — while **keeping a public
demo lane** so anonymous visitors can still run one test and watch its result.

## Scope

In: Supabase-Auth accounts, the demo/authed access split, JWT verification on the
backend, the auth UI in the existing SPA, per-IP rate limiting on the demo lane.

Out: domains / feature registry / Playwright scripts (sub-projects 2–3), teams /
multi-user workspaces, OAuth/social login, per-user RLS policies (named deferred work).

## Key decision: tenant model

**One user = one tenant. Reuse the existing `org_id` column as the Supabase Auth
user id (`auth.users.id`).**

- No schema rename, no custom `users` table. Supabase `auth.users` **is** the PRD's
  `User` entity (id, email, password_hash, created_at all live there).
- Every existing `org_id`-scoped table and endpoint keeps working unchanged; the
  value flowing through `current_org()` just becomes a real uid instead of the fixed
  `DEFAULT_ORG_ID` constant.
- Teams/workspaces stay out of scope; when they arrive (later), a real org layer is
  added above the user — the seam already supports it.

## Architecture

### Backend auth flow

- **`current_org()` gets a real body.** Reads `Authorization: Bearer <token>`,
  verifies the Supabase access token, returns its `sub` (uid) as the org. No header
  or invalid/expired token → returns the **demo org sentinel** (the existing
  `DEFAULT_ORG_ID`, repurposed as `DEMO_ORG_ID`) and marks the request anonymous.
  Endpoint signatures do **not** change (they already `Depends(current_org)`).
- **JWT verification:** **CORRECTED during implementation (see DECISIONS D12).** The
  hosted project signs tokens with **ES256 (asymmetric)**, not HS256 — so verification
  is via **JWKS** (PyJWT `PyJWKClient` against `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`),
  `algorithms=["ES256"]`, `audience="authenticated"`, fail-closed to demo. **No
  `SUPABASE_JWT_SECRET` is used** — the only required config is `SUPABASE_URL` (already
  set); needs the `cryptography` lib. (The original HS256-shared-secret plan below was
  wrong for this project and was not shipped.)
- **Two-tier access via a second dependency `require_user()`** — returns HTTP 401 for
  anonymous requests. Guards authed-only routes (`/runs` history, the future
  domains/memory endpoints). The run/observe routes stay reachable by demo users:
  `/run`, `/events/{id}`, `/report/{id}`, `/artifact`, `/live`.

### Demo lane

- Anonymous `POST /run` → tagged to `DEMO_ORG_ID`, **rate-limited per client IP**
  with an in-process counter (sound under the single-worker constraint
  `[[no-multi-worker]]`).
  `# ponytail: in-proc per-IP bucket, move to Redis if multi-worker`
- Demo users watch their run via the returned `run_id` (live stream + report) but
  **cannot** list history or access memory — that gap is the upsell.
- Run-ids are unguessable UUIDs, so the shared demo org does not leak in practice
  (you must already hold the id to fetch a demo run). Accepted simplification.

### Frontend (existing single-file SPA, `server/static/index.html`)

Designed against the actual SPA; matches its existing CSS variables and component
styling. No framework, no build step.

- **supabase-js via one CDN `<script>`.** It owns signup, login, password-reset
  email, session persistence (localStorage), and **token auto-refresh**.
- **Modal** for log-in / sign-up / forgot-password; **full-page state** for reset
  password (user arrives on a fresh tab from the email link).
- **Header strip:** Log in / Sign up on the right → collapses to an account menu
  (Sign out) when authed. `<h1>` moves into the header.
- **Upsell banner:** shown once, *after* a demo run finishes (`run_finished` event),
  never on page load — one prompt at the moment value was just demonstrated.
- **History panel:** `GET /runs` (already exists); visible only when authed.
- **JS view-state** `authState = 'demo' | 'authed'`, driven by
  `supabase.auth.onAuthStateChange` (fires on load from localStorage and on
  sign-in/out). New functions: `showModal(subview)`, `closeModal()`,
  `renderHeader(session)`, `loadHistory()`, `handleResetFragment()`.
- **Auth on fetches:** attach the bearer token via `supabase.auth.getSession()`
  **per call** (not cached at run-start) so long runs survive the 1-hour token
  expiry — supabase-js refreshes in the background and `getSession()` returns fresh.
- Forms → supabase-js calls: `signInWithPassword`, `signUp` (Supabase sends the
  confirmation email; show "check your inbox"), `resetPasswordForEmail`
  (`redirectTo: origin + '/?reset=1'`), `updateUser({ password })`.
- Estimated ~180–220 lines added to the one file. No new files.

## Data flow

```
Browser (supabase-js session)
  │  Authorization: Bearer <access_token>   (omitted when anonymous)
  ▼
FastAPI route  ──Depends──▶  current_org()
                               ├─ valid JWT  → uid  (authed tenant)
                               └─ none/invalid → DEMO_ORG_ID (anonymous)
  │
  ├─ authed-only routes also Depends(require_user) → 401 if anonymous
  ▼
RunStore / ContextStore  (already org-scoped; unchanged)
```

## Error handling

- Invalid/expired/missing token is **not** an error on demo-reachable routes — it
  degrades to the demo tenant. On authed-only routes, `require_user()` returns a
  clean 401 (frontend opens the login modal).
- Rate-limit exceeded on the demo lane → HTTP 429 with a message pointing to signup.
- Reset-password tokens arrive in the URL **fragment** (`#access_token…&type=recovery`),
  not the query string — parse `window.location.hash.slice(1)`. The `redirectTo`
  origin must be in Supabase's Redirect-URLs allowlist (add localhost + Railway).

## Security

- **RLS stance unchanged for v1:** tables stay RLS-on / no-policy; the backend holds
  the service-role key and enforces isolation in-app via the now-real `current_org()`.
  Sound because the uid comes from a *verified* JWT. Per-user RLS policies remain in
  the named deferred work (defense-in-depth).
- `secrets.redact()` and the "credentials/OTP never sent to the LLM" rules are
  untouched — accounts do not change target-app credential handling.
- New env var: `SUPABASE_JWT_SECRET` (already have `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`). The frontend uses the anon key for supabase-js.

## Testing

- Unit (non-browser, fast):
  - `current_org()`: valid token → uid; missing/invalid/expired token → demo
    sentinel + anonymous flag.
  - `require_user()`: 401 for anonymous, passes through for authed.
  - Demo rate-limiter: Nth demo run from one IP → 429.
- Existing single-tenant tests keep passing because demo == the old default org.

## Affected modules

| File | Change |
|------|--------|
| `auth.py` | `current_org()` gains JWT verify + demo fallback; add `require_user()`, `DEMO_ORG_ID` |
| `server/app.py` | add `Depends(require_user)` to `/runs` (+ future memory routes); 429 on demo-lane rate limit |
| `config.py` | add `SUPABASE_JWT_SECRET` setting |
| `server/static/index.html` | auth UI (modal + reset page + header + upsell + history), supabase-js, bearer on fetches |
| `requirements.txt` | add `PyJWT` (if not already present transitively) |
| `tests/` | new unit tests for `current_org`/`require_user`/rate-limit |

## Open items to confirm during implementation

- Verify `SUPABASE_JWT_SECRET` value source (Supabase dashboard → API settings).
- Confirm `PyJWT` is not already available before adding it.
- Add Redirect URLs (localhost + Railway) in the Supabase Auth dashboard.
