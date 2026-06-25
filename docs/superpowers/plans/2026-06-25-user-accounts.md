# User Accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Supabase-Auth email/password accounts so runs/context/memory scope to a user, while keeping a public demo lane (anonymous can run + watch one test, rate-limited; history/memory require login).

**Architecture:** One user = one tenant — reuse the existing `org_id` column as the Supabase Auth user id. `current_org()` verifies the bearer JWT (local HS256 via PyJWT) and returns the `sub` uid, or falls back to the `DEMO_ORG_ID` sentinel when anonymous. A new `require_user()` dependency 401s anonymous requests on authed-only routes. Demo `POST /run` is rate-limited per client IP with an in-process fixed-window limiter (sound under the single-worker constraint). Auth UI is added to the existing single-file SPA via supabase-js (CDN, no build step).

**Tech Stack:** FastAPI, PyJWT (HS256), Supabase Auth, supabase-js (CDN), pytest (`asyncio_mode = auto`), vanilla JS SPA.

**Spec:** `docs/superpowers/specs/2026-06-25-user-accounts-design.md`

---

## File structure

| File | Responsibility | Change |
|------|----------------|--------|
| `src/qa_agent/config.py` | Settings | add `supabase_jwt_secret`, `demo_run_limit`, `demo_run_window_s` |
| `src/qa_agent/auth.py` | Auth seam | `verify_supabase_token()` helper, `current_org()` body, `require_user()`, `DEMO_ORG_ID` |
| `src/qa_agent/ratelimit.py` | Per-key fixed-window limiter | **new** |
| `src/qa_agent/server/app.py` | Routes | build limiter in lifespan; gate `/runs` with `require_user`; rate-limit demo `/run`; `_client_ip` helper |
| `src/qa_agent/server/static/index.html` | SPA | supabase-js, auth modal + reset page + header + upsell + history, bearer on fetches |
| `requirements.txt` | Deps | pin `PyJWT` |
| `tests/test_auth.py` | Auth unit tests | extend |
| `tests/test_ratelimit.py` | Limiter unit tests | **new** |
| `tests/test_server_runs.py` | Endpoint tests | update gated `/runs` tests, add demo 401 + 429 tests |

**Note on the frontend task (Task 7):** the SPA change is ~200 lines of vanilla JS/HTML/CSS in one file and there is no JS test harness in this repo. Per the project instruction "use the front-end agent for front-end," Task 7 is implemented by dispatching the `frontend-developer` agent against the committed design, then verified manually in a browser. The other tasks follow strict pytest TDD.

---

## Task 1: Settings — JWT secret + demo limit knobs

**Files:**
- Modify: `src/qa_agent/config.py`
- Test: `tests/test_config.py`

- [ ] **Step 1: Write the failing test**

Add to `tests/test_config.py`:

```python
def test_supabase_jwt_secret_and_demo_limits_default(monkeypatch):
    from qa_agent.config import Settings
    s = Settings()
    assert s.supabase_jwt_secret == ""
    assert s.demo_run_limit == 3
    assert s.demo_run_window_s == 3600.0


def test_supabase_jwt_secret_reads_env(monkeypatch):
    from qa_agent.config import Settings
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "shhh")
    assert Settings().supabase_jwt_secret == "shhh"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_config.py -k "demo_limits or jwt_secret" -v`
Expected: FAIL (`AttributeError` / unknown attribute `supabase_jwt_secret`).

- [ ] **Step 3: Add the settings**

In `src/qa_agent/config.py`, after the existing `supabase_anon_key` line (currently line 53), add:

```python
    supabase_jwt_secret: str = Field(default="", validation_alias="SUPABASE_JWT_SECRET")
    demo_run_limit: int = Field(default=3, validation_alias="QA_DEMO_RUN_LIMIT")
    demo_run_window_s: float = Field(default=3600.0, validation_alias="QA_DEMO_RUN_WINDOW_S")
```

- [ ] **Step 4: Run test to verify it passes**

Run: `../.venv/bin/pytest tests/test_config.py -k "demo_limits or jwt_secret" -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/config.py tests/test_config.py
git commit -m "feat(config): SUPABASE_JWT_SECRET + demo-lane rate-limit settings"
```

---

## Task 2: JWT verification helper

A pure function so verification is unit-testable without HTTP. Returns the uid or `None`.

**Files:**
- Modify: `src/qa_agent/auth.py`
- Test: `tests/test_auth.py`

- [ ] **Step 1: Write the failing test**

Add to `tests/test_auth.py`:

```python
import time
import jwt
import pytest

from qa_agent.auth import verify_supabase_token

_SECRET = "test-secret"


def _token(**over) -> str:
    claims = {"sub": "user-123", "aud": "authenticated", "exp": int(time.time()) + 3600}
    claims.update(over)
    return jwt.encode(claims, _SECRET, algorithm="HS256")


def test_verify_returns_sub_for_valid_token():
    assert verify_supabase_token(_token(), _SECRET) == "user-123"


def test_verify_rejects_bad_signature():
    assert verify_supabase_token(_token(), "wrong-secret") is None


def test_verify_rejects_expired():
    assert verify_supabase_token(_token(exp=int(time.time()) - 10), _SECRET) is None


def test_verify_none_when_no_secret():
    assert verify_supabase_token(_token(), "") is None


def test_verify_none_on_garbage():
    assert verify_supabase_token("not.a.jwt", _SECRET) is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_auth.py -k verify -v`
Expected: FAIL (`ImportError: cannot import name 'verify_supabase_token'`).

- [ ] **Step 3: Implement the helper**

Replace the entire contents of `src/qa_agent/auth.py` with:

```python
"""Auth seam. A request maps to a tenant (org). With a valid Supabase bearer
token, the tenant is the user's auth uid; otherwise it falls back to the public
demo tenant. `require_user` gates authed-only routes.

Endpoint signatures do not change — they already Depends(current_org)."""

import jwt
from fastapi import Depends, Header, HTTPException

from qa_agent.config import get_settings

# Repurposed: the old fixed default org is now the shared public demo tenant.
DEFAULT_ORG_ID = "00000000-0000-0000-0000-000000000001"
DEMO_ORG_ID = DEFAULT_ORG_ID


def verify_supabase_token(token: str, secret: str) -> str | None:
    """Return the Supabase user id (`sub`) for a valid HS256 access token, else None.
    Returns None on missing secret, bad signature, expiry, or any malformed token."""
    if not secret:
        return None
    try:
        claims = jwt.decode(token, secret, algorithms=["HS256"], audience="authenticated")
    except jwt.PyJWTError:
        return None
    sub = claims.get("sub")
    return sub if isinstance(sub, str) and sub else None


async def current_org(authorization: str | None = Header(default=None)) -> str:
    """FastAPI dependency. Verified bearer token -> the user's uid; otherwise the
    demo tenant. Called with no args (tests) -> demo tenant."""
    if authorization and authorization.lower().startswith("bearer "):
        uid = verify_supabase_token(authorization[7:].strip(), get_settings().supabase_jwt_secret)
        if uid:
            return uid
    return DEMO_ORG_ID


async def require_user(org: str = Depends(current_org)) -> str:
    """Dependency for authed-only routes. 401 for anonymous (demo) requests."""
    if org == DEMO_ORG_ID:
        raise HTTPException(status_code=401, detail="login required")
    return org
```

- [ ] **Step 4: Run test to verify it passes**

Run: `../.venv/bin/pytest tests/test_auth.py -k verify -v`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/auth.py tests/test_auth.py
git commit -m "feat(auth): Supabase JWT verification + demo fallback + require_user"
```

---

## Task 3: `current_org()` + `require_user()` behavior tests

Tasks 2's code already implements these; this task adds the dependency-level tests and updates the pre-existing default-org test.

**Files:**
- Modify: `tests/test_auth.py`

- [ ] **Step 1: Update the stale test + add behavior tests**

In `tests/test_auth.py`, the existing `test_current_org_returns_default` still holds (no header → demo == DEFAULT_ORG_ID). Add:

```python
from qa_agent.auth import DEMO_ORG_ID, require_user, current_org
from qa_agent.config import get_settings


async def test_current_org_anonymous_without_header():
    assert await current_org(None) == DEMO_ORG_ID


async def test_current_org_anonymous_on_garbage_header():
    assert await current_org("Bearer not.a.jwt") == DEMO_ORG_ID


async def test_current_org_returns_uid_for_valid_token(monkeypatch):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", _SECRET)
    get_settings.cache_clear()
    try:
        assert await current_org(f"Bearer {_token(sub='abc')}") == "abc"
    finally:
        get_settings.cache_clear()


async def test_require_user_blocks_demo():
    with pytest.raises(HTTPException) as e:
        await require_user(DEMO_ORG_ID)
    assert e.value.status_code == 401


async def test_require_user_passes_uid():
    assert await require_user("abc") == "abc"
```

- [ ] **Step 2: Run the full auth test file**

Run: `../.venv/bin/pytest tests/test_auth.py -v`
Expected: PASS (all, including the original two).

- [ ] **Step 3: Commit**

```bash
git add tests/test_auth.py
git commit -m "test(auth): current_org token path + require_user gating"
```

---

## Task 4: Demo-lane rate limiter

**Files:**
- Create: `src/qa_agent/ratelimit.py`
- Test: `tests/test_ratelimit.py`

- [ ] **Step 1: Write the failing test**

Create `tests/test_ratelimit.py`:

```python
from qa_agent.ratelimit import RateLimiter


def test_allows_up_to_limit_then_blocks():
    rl = RateLimiter(limit=2, window_s=100)
    assert rl.allow("ip", now=0) is True
    assert rl.allow("ip", now=1) is True
    assert rl.allow("ip", now=2) is False


def test_window_resets_after_expiry():
    rl = RateLimiter(limit=1, window_s=100)
    assert rl.allow("ip", now=0) is True
    assert rl.allow("ip", now=50) is False
    assert rl.allow("ip", now=101) is True


def test_keys_are_independent():
    rl = RateLimiter(limit=1, window_s=100)
    assert rl.allow("a", now=0) is True
    assert rl.allow("b", now=0) is True
```

- [ ] **Step 2: Run test to verify it fails**

Run: `../.venv/bin/pytest tests/test_ratelimit.py -v`
Expected: FAIL (`ModuleNotFoundError: qa_agent.ratelimit`).

- [ ] **Step 3: Implement the limiter**

Create `src/qa_agent/ratelimit.py`:

```python
import time
from collections import defaultdict


class RateLimiter:
    """In-process fixed-window limiter keyed by an arbitrary string (e.g. client IP).
    Sound under the single-worker deploy; not shared across replicas.
    # ponytail: in-proc per-key window, move to Redis only if we ever run multi-worker."""

    def __init__(self, limit: int, window_s: float):
        self.limit = limit
        self.window_s = window_s
        self._hits: dict[str, list[float]] = defaultdict(list)

    def allow(self, key: str, now: float | None = None) -> bool:
        """Record an attempt; True if within the limit for the current window."""
        now = time.monotonic() if now is None else now
        hits = self._hits[key]
        cutoff = now - self.window_s
        hits[:] = [t for t in hits if t > cutoff]
        if len(hits) >= self.limit:
            return False
        hits.append(now)
        return True
```

- [ ] **Step 4: Run test to verify it passes**

Run: `../.venv/bin/pytest tests/test_ratelimit.py -v`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/ratelimit.py tests/test_ratelimit.py
git commit -m "feat(ratelimit): in-process fixed-window limiter for the demo lane"
```

---

## Task 5: Pin PyJWT

**Files:**
- Modify: `requirements.txt`

- [ ] **Step 1: Add the pin**

Append to `requirements.txt`:

```
PyJWT==2.13.0
```

- [ ] **Step 2: Verify install + import**

Run: `../.venv/bin/pip install -r requirements.txt && ../.venv/bin/python -c "import jwt; print(jwt.__version__)"`
Expected: prints `2.13.0`.

- [ ] **Step 3: Commit**

```bash
git add requirements.txt
git commit -m "build: pin PyJWT (now a direct dependency)"
```

---

## Task 6: Wire auth + rate limit into the API

Gate `/runs` behind login; rate-limit demo `POST /run`; build the limiter in the lifespan.

**Files:**
- Modify: `src/qa_agent/server/app.py`
- Test: `tests/test_server_runs.py`

- [ ] **Step 1: Write the failing tests**

In `tests/test_server_runs.py`, **replace** `test_list_runs_empty_ok` and `test_list_runs_returns_seeded_run` with authed versions, and **add** the demo-gating + rate-limit tests. First, add imports near the top:

```python
from qa_agent.auth import current_org, require_user, DEMO_ORG_ID
from qa_agent.ratelimit import RateLimiter

_UID = "11111111-1111-1111-1111-111111111111"
```

Replace the two list tests:

```python
def test_list_runs_requires_login(client):
    # Anonymous (demo) caller must be rejected from history.
    r = client.get("/runs")
    assert r.status_code == 401


def test_list_runs_empty_ok_when_authed(client):
    app.dependency_overrides[current_org] = lambda: _UID
    try:
        r = client.get("/runs")
        assert r.status_code == 200
        assert r.json() == {"runs": []}
    finally:
        app.dependency_overrides.pop(current_org, None)


def test_list_runs_returns_seeded_run_when_authed(client, stores):
    run_store, _ = stores
    rec = RunRecord(
        id="abc123", org_id=_UID, url="https://example.com/x",
        brief=None, status="finished", summary="all good",
        passed=2, total=3, defect_count=1,
    )
    asyncio.run(run_store.create_run(rec))

    app.dependency_overrides[current_org] = lambda: _UID
    try:
        r = client.get("/runs")
        assert r.status_code == 200
        runs = r.json()["runs"]
        assert len(runs) == 1 and runs[0]["id"] == "abc123"
        assert runs[0]["summary"] == "all good"
    finally:
        app.dependency_overrides.pop(current_org, None)
```

Add the demo rate-limit test (uses the existing fake-run_qa pattern):

```python
def test_demo_run_rate_limited(client, monkeypatch):
    async def _fake_run_qa(url, brief, creds, settings, *, run_store, context_store,
                           org_id, run_id, agent_factory=None, email_account=None):
        yield {"type": "run_started", "thread_id": run_id, "url": url}

    monkeypatch.setattr(app_module, "run_qa", _fake_run_qa)
    # Force a tiny limit for the demo tenant.
    app.state.demo_limiter = RateLimiter(limit=1, window_s=1000)

    r1 = client.post("/run", json={"url": "https://example.com/x"})
    assert r1.status_code == 200
    r2 = client.post("/run", json={"url": "https://example.com/x"})
    assert r2.status_code == 429
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `../.venv/bin/pytest tests/test_server_runs.py -k "list_runs or demo_run" -v`
Expected: FAIL (`/runs` still 200 anonymous; no `demo_limiter` on app.state; no 429).

- [ ] **Step 3: Build the limiter in the lifespan**

In `src/qa_agent/server/app.py`, inside `lifespan` (after the dispatcher line, currently line 39), add:

```python
    app.state.demo_limiter = RateLimiter(
        limit=settings.demo_run_limit, window_s=settings.demo_run_window_s
    )
```

- [ ] **Step 4: Add imports + `_client_ip` helper**

Update the auth import (line 17) and add the ratelimit import:

```python
from qa_agent.auth import current_org, require_user, DEMO_ORG_ID
from qa_agent.ratelimit import RateLimiter
```

Add this helper near the other module-level helpers (after `get_context_store`, ~line 69):

```python
def _client_ip(request: Request) -> str:
    """Best-effort client IP. Behind Railway's proxy the real IP is the first
    X-Forwarded-For hop; fall back to the socket peer."""
    xff = request.headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
```

- [ ] **Step 5: Rate-limit demo `POST /run`**

In `start_run` (after `run_id = uuid.uuid4().hex`, currently line 139), add:

```python
    if org == DEMO_ORG_ID and not request.app.state.demo_limiter.allow(_client_ip(request)):
        raise HTTPException(
            status_code=429, detail="demo limit reached — sign up to run more"
        )
```

- [ ] **Step 6: Gate `/runs` behind login**

In `list_runs` (line 168), change the dependency:

```python
async def list_runs(org: str = Depends(require_user), store=Depends(get_run_store)) -> dict:
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `../.venv/bin/pytest tests/test_server_runs.py -v`
Expected: PASS (all — the gated tests and the rest).

- [ ] **Step 8: Run the full non-browser suite (no regressions)**

Run: `../.venv/bin/pytest -m "not browser" -q`
Expected: PASS. (If any other test calls `/runs` anonymously, authenticate it the same way.)

- [ ] **Step 9: Commit**

```bash
git add src/qa_agent/server/app.py tests/test_server_runs.py
git commit -m "feat(api): gate /runs behind login; rate-limit demo /run"
```

---

## Task 7: Frontend — auth UI in the SPA (front-end agent)

No pytest harness exists for the SPA. Implement by dispatching the front-end agent against the committed design, then verify in a browser. Keep it one file, reuse existing styles, no build step.

**Files:**
- Modify: `src/qa_agent/server/static/index.html`

- [ ] **Step 1: Dispatch the front-end agent to implement**

Use the Agent tool, `subagent_type: frontend-developer`. Prompt it to read `src/qa_agent/server/static/index.html` and the spec `docs/superpowers/specs/2026-06-25-user-accounts-design.md`, then implement (matching existing CSS exactly, single file):
- supabase-js via CDN `<script>` in `<head>`.
- A Supabase client init reading the project URL + anon key. Inject these at page load — add a tiny `GET /config` endpoint (below) returning `{supabase_url, supabase_anon_key}` so the keys aren't hard-coded in the static file.
- Header strip (Log in / Sign up → account menu w/ Sign out when authed).
- `#auth-modal` with `login` / `signup` / `forgot` subviews → `signInWithPassword`, `signUp`, `resetPasswordForEmail({ redirectTo: origin + '/?reset=1' })`.
- Reset-password full-page state, detected from the URL **fragment** (`new URLSearchParams(location.hash.slice(1))`, `type=recovery`) → `updateUser({ password })`.
- `#upsell-banner` shown once after a demo `run_finished`, hidden when authed.
- `#history-panel` (`GET /runs`) visible only when authed.
- `onAuthStateChange` drives an `authState` variable and re-renders header/panels.
- A token-attach helper used by the `/run`, `/runs`, and `/context` fetches:

```javascript
async function authHeaders() {
  const { data } = await supabase.auth.getSession();   // auto-refreshes; never cache
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}
```

- [ ] **Step 2: Add the `/config` endpoint** (so the SPA gets the anon key without hard-coding)

In `src/qa_agent/server/app.py`, add near `health`:

```python
@app.get("/config")
def public_config(request: Request) -> dict:
    s = get_settings()
    return {"supabase_url": s.supabase_url, "supabase_anon_key": s.supabase_anon_key}
```

And a test in `tests/test_server_runs.py`:

```python
def test_config_exposes_only_public_keys(client):
    body = client.get("/config").json()
    assert set(body) == {"supabase_url", "supabase_anon_key"}  # never the service-role/jwt secret
```

Run: `../.venv/bin/pytest tests/test_server_runs.py -k config -v` → PASS.

- [ ] **Step 3: Manual browser verification**

Start the app: `PYTHONPATH=src ../.venv/bin/python -m qa_agent` (needs a real `.env` with `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`). Check:
- Logged-out: can submit a run, watch it, and after it finishes the upsell banner appears. No history panel.
- Sign up → confirmation email arrives (Supabase). Confirm, then log in.
- Logged in: header shows account menu; history panel lists `GET /runs`; running a test saves under the account (visible after refresh).
- Forgot password → email → reset link opens the reset page → set new password → log in works.
- Demo limit: exceed `QA_DEMO_RUN_LIMIT` from one browser → 429 surfaced in the UI.

- [ ] **Step 4: Commit**

```bash
git add src/qa_agent/server/static/index.html src/qa_agent/server/app.py tests/test_server_runs.py
git commit -m "feat(ui): account auth (login/signup/reset) + demo upsell + history panel"
```

---

## Task 8: Supabase dashboard + deploy config (ops checklist)

Not code — required for the feature to work end-to-end. Do once per environment.

- [ ] **Step 1: Get the JWT secret.** Supabase dashboard → Project Settings → API → "JWT Secret". Set it locally in `.env` as `SUPABASE_JWT_SECRET=...` and in Railway env.
- [ ] **Step 2: Redirect URLs.** Supabase dashboard → Authentication → URL Configuration → add `http://127.0.0.1:8000`, `http://localhost:8000`, and the Railway public URL to "Redirect URLs" (else reset emails are rejected).
- [ ] **Step 3: Email confirmations.** Confirm the desired signup-confirmation setting (Authentication → Providers → Email). Default = confirmation required; the UI already messages "check your inbox".
- [ ] **Step 4: Railway env.** Ensure `SUPABASE_JWT_SECRET` (new) is set alongside the existing `SUPABASE_URL`/`SUPABASE_ANON_KEY`/`SUPABASE_SERVICE_ROLE_KEY`/`OPENROUTER`.

---

## Task 9: Docs + master-space update

**Files:**
- Modify: `agent/status.md`, `agent/INDEX.md`, `CLAUDE.md`
- Create: `agent/knowledge/auth-tenant-model.md`

- [ ] **Step 1: Knowledge atom.** Create `agent/knowledge/auth-tenant-model.md` (frontmatter: name/description/type=decision/updated) recording: one-user-one-tenant via `org_id`=auth uid; `current_org()` verifies JWT or returns `DEMO_ORG_ID`; `require_user()` gates authed routes; demo lane is rate-limited. Link `[[public-url-open]]` and `[[no-multi-worker]]`. Update `[[public-url-open]]` to note the gate now exists for `/runs` (demo lane remains open by design).
- [ ] **Step 2: INDEX + status.** Add the atom's one-line row to `agent/INDEX.md`; update `agent/status.md` "Where we are" (accounts shipped; demo lane open).
- [ ] **Step 3: CLAUDE.md.** Update the "No deploy gate (accepted risk)" paragraph and the "Real auth" deferred item to reflect: real auth landed for accounts; per-user RLS policies still deferred.
- [ ] **Step 4: Link check.** Run: `python3 agent/check_links.py` → must print `OK`.
- [ ] **Step 5: Commit.**

```bash
git add agent/ CLAUDE.md
git commit -m "docs: record auth tenant model; update status + deferred work"
```

---

## Self-review

**Spec coverage:**
- Tenant model (org_id = uid, no users table) → Task 2 (`current_org`, `DEMO_ORG_ID`). ✓
- JWT verify (HS256/PyJWT/`SUPABASE_JWT_SECRET`) → Tasks 1, 2, 5. ✓
- Two-tier access (`require_user`, demo-reachable run/observe routes) → Tasks 2, 6. ✓
- Demo lane rate limit (per-IP, in-process) → Tasks 4, 6. ✓
- Frontend (supabase-js, modal, reset, upsell, history, per-call bearer) → Task 7. ✓
- Public config endpoint (anon key delivery) → Task 7 Step 2. ✓
- RLS stance unchanged / redaction untouched → no code change needed (documented Task 9). ✓
- Error handling (401 authed-only, 429 demo, reset fragment) → Tasks 6, 7. ✓
- Testing (current_org/require_user/limiter; existing tests pass) → Tasks 3, 4, 6. ✓
- Ops (JWT secret, redirect URLs, Railway env) → Task 8. ✓

**Placeholder scan:** none — every code step has concrete code; ops/frontend steps are explicit.

**Type consistency:** `verify_supabase_token(token, secret) -> str | None`, `current_org(authorization) -> str`, `require_user(org) -> str`, `RateLimiter(limit, window_s).allow(key, now=None) -> bool`, `DEMO_ORG_ID` — used consistently across Tasks 2/3/4/6. The fake `run_qa` signature matches the existing one in `test_server_runs.py`.

**Decision noted vs spec:** the spec mentioned an "anonymous flag"; the plan implements the equivalent by comparing `org == DEMO_ORG_ID` in `require_user` (no separate flag needed — simpler, same behavior).
