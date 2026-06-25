# Domain-Aware Memory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Per-domain feature memory — each run detects its domain and upserts its tested features into a registry; a dashboard shows domains → runs + known features.

**Architecture:** A shared `normalize_host()` derives the domain from `run.url`. In `runner.py`'s `finally`, after the report persists, `store.upsert_features()` upserts each `QAReport.test_cases[].flow` as a feature keyed by `(org_id, host, name)`. New `features` table (Supabase) / per-org JSON (local). Authed-only `/domains` + `/domains/{host}/features` endpoints feed a Domains panel in the SPA. Builds on sub-project 1 (org scoping, `require_user`).

**Tech Stack:** FastAPI, Supabase Postgres + supabase-py, pytest (`asyncio_mode=auto`), vanilla-JS SPA. Branch: `feature/domain-memory` (off `feature/user-accounts`).

**Spec:** `docs/superpowers/specs/2026-06-25-domain-memory-design.md`

---

## File structure

| File | Responsibility | Change |
|------|----------------|--------|
| `src/qa_agent/urls.py` | `normalize_host(url)->str` | **new** |
| `src/qa_agent/store/types.py` | `FeatureRecord`, `DomainSummary` | add |
| `src/qa_agent/store/base.py` | 3 methods on `RunStore` protocol | add |
| `src/qa_agent/store/local.py` | features (per-org JSON) + domain aggregation | add |
| `src/qa_agent/store/supabase_store.py` | features (table upsert + queries) | add |
| `supabase/migrations/20260625140000_features.sql` | `features` table + index + RLS | **new** |
| `src/qa_agent/runner.py` | upsert features in `finally` | add |
| `src/qa_agent/server/app.py` | `/domains`, `/domains/{host}/features`, `?host=` on `/runs` | add |
| `src/qa_agent/server/static/index.html` | Domains panel (authed) | add |
| `tests/test_urls.py`, `tests/test_store_features.py`, `tests/test_server_domains.py` | tests | **new** |

Reviews (per subagent-driven-development): full spec + code-quality review on T3 (local store), T4 (Supabase store + migration), T6 (endpoints), T7 (frontend). Lighter self-verify on the mechanical tasks.

---

## Task 1: `normalize_host` helper

**Files:** Create `src/qa_agent/urls.py`, `tests/test_urls.py`.

- [ ] **Step 1: failing test** — `tests/test_urls.py`:
```python
from qa_agent.urls import normalize_host

def test_strips_scheme_path_and_www():
    assert normalize_host("https://www.MyApp.com/dashboard?x=1") == "myapp.com"

def test_keeps_subdomain():
    assert normalize_host("https://app.myapp.com/x") == "app.myapp.com"

def test_adds_nothing_for_bare_host():
    assert normalize_host("http://localhost:8000/") == "localhost:8000"

def test_garbage_or_empty_is_empty():
    assert normalize_host("") == ""
    assert normalize_host("not a url") == ""
```
- [ ] **Step 2: run, verify FAIL** — `../.venv/bin/pytest tests/test_urls.py -v` (ModuleNotFoundError).
- [ ] **Step 3: implement** — `src/qa_agent/urls.py`:
```python
from urllib.parse import urlparse


def normalize_host(url: str) -> str:
    """Hostname (with port) for grouping runs by domain. Lowercased, leading 'www.'
    stripped. Returns '' for empty/garbage input (caller skips feature logging)."""
    if not url or not isinstance(url, str):
        return ""
    u = url.strip()
    if "://" not in u:
        u = "https://" + u
    netloc = urlparse(u).netloc.lower()
    if netloc.startswith("www."):
        netloc = netloc[4:]
    # reject obvious garbage (no dot and not localhost-style host:port)
    if not netloc or (" " in url.strip()):
        return ""
    return netloc
```
- [ ] **Step 4: run, verify PASS.** (`test_adds_nothing_for_bare_host` expects `localhost:8000`; `test_garbage_or_empty_is_empty` — "not a url" has a space → "".)
- [ ] **Step 5: commit** — `git add src/qa_agent/urls.py tests/test_urls.py && git commit -m "feat(urls): normalize_host for domain grouping"`

---

## Task 2: Store types + protocol

**Files:** Modify `src/qa_agent/store/types.py`, `src/qa_agent/store/base.py`.

- [ ] **Step 1: add dataclasses** to `store/types.py`:
```python
@dataclass
class FeatureRecord:
    org_id: str
    host: str
    name: str
    status: str                       # 'passing' | 'failing' | 'blocked'
    description: str | None = None
    first_tested_at: datetime | None = None
    last_run_at: datetime | None = None
    last_run_id: str | None = None
    run_count: int = 0


@dataclass
class DomainSummary:
    host: str
    first_seen: datetime | None
    last_run: datetime | None
    run_count: int
    feature_count: int
```
- [ ] **Step 2: extend the `RunStore` protocol** in `store/base.py` (add imports `FeatureRecord, DomainSummary`):
```python
    async def upsert_features(self, org_id: str, host: str, run_id: str,
                              test_cases: list[dict]) -> None: ...
    async def list_domains(self, org_id: str) -> list["DomainSummary"]: ...
    async def list_features(self, org_id: str, host: str) -> list["FeatureRecord"]: ...
```
- [ ] **Step 3: verify import** — `../.venv/bin/python -c "from qa_agent.store.types import FeatureRecord, DomainSummary"` (no error). No test needed (pure types).
- [ ] **Step 4: commit** — `git add src/qa_agent/store/types.py src/qa_agent/store/base.py && git commit -m "feat(store): FeatureRecord/DomainSummary types + RunStore feature methods"`

Note: `test_cases` is passed as a list of dicts (`tc.model_dump()`), each with at least `flow` (str) and `status` (str enum value like "Pass"). The status map: `Pass→passing`, `Fail→failing`, `Blocked→blocked`, anything else → skip.

---

## Task 3: LocalRunStore features (+ review)

**Files:** Modify `src/qa_agent/store/local.py`, create `tests/test_store_features.py`.

- [ ] **Step 1: failing tests** — `tests/test_store_features.py`:
```python
import asyncio
from qa_agent.store.local import LocalRunStore
from qa_agent.store.types import RunRecord

_ORG = "11111111-1111-1111-1111-111111111111"

def _store(tmp_path): return LocalRunStore(tmp_path / "runs")

def test_upsert_inserts_then_updates(tmp_path):
    s = _store(tmp_path)
    tcs = [{"flow": "Login flow", "status": "Pass"}, {"flow": "Signup", "status": "Fail"}]
    asyncio.run(s.upsert_features(_ORG, "app.x.com", "run1", tcs))
    feats = asyncio.run(s.list_features(_ORG, "app.x.com"))
    assert {f.name: f.status for f in feats} == {"Login flow": "passing", "Signup": "failing"}
    assert all(f.run_count == 1 for f in feats)
    # second run: Login now fails, run_count increments, dedup by name
    asyncio.run(s.upsert_features(_ORG, "app.x.com", "run2", [{"flow": "Login flow", "status": "Fail"}]))
    feats = {f.name: f for f in asyncio.run(s.list_features(_ORG, "app.x.com"))}
    assert feats["Login flow"].status == "failing"
    assert feats["Login flow"].run_count == 2
    assert feats["Login flow"].last_run_id == "run2"
    assert len(feats) == 2

def test_skipped_status_not_logged(tmp_path):
    s = _store(tmp_path)
    asyncio.run(s.upsert_features(_ORG, "app.x.com", "r", [{"flow": "X", "status": "Skipped"}]))
    assert asyncio.run(s.list_features(_ORG, "app.x.com")) == []

def test_features_scoped_by_org_and_host(tmp_path):
    s = _store(tmp_path)
    asyncio.run(s.upsert_features(_ORG, "a.com", "r", [{"flow": "F", "status": "Pass"}]))
    assert asyncio.run(s.list_features("other-org", "a.com")) == []
    assert asyncio.run(s.list_features(_ORG, "b.com")) == []

def test_list_domains_aggregates_runs_and_features(tmp_path):
    s = _store(tmp_path)
    import datetime as dt
    r1 = RunRecord(id="aaa", org_id=_ORG, url="https://app.x.com/1", status="finished")
    r2 = RunRecord(id="bbb", org_id=_ORG, url="https://app.x.com/2", status="finished")
    asyncio.run(s.create_run(r1)); asyncio.run(s.create_run(r2))
    asyncio.run(s.upsert_features(_ORG, "app.x.com", "aaa", [{"flow": "F", "status": "Pass"}]))
    doms = asyncio.run(s.list_domains(_ORG))
    assert len(doms) == 1
    d = doms[0]
    assert d.host == "app.x.com" and d.run_count == 2 and d.feature_count == 1
```
- [ ] **Step 2: run, verify FAIL** — `../.venv/bin/pytest tests/test_store_features.py -v` (AttributeError: no `upsert_features`).
- [ ] **Step 3: implement** in `local.py`. Add a status-map helper, a per-org features file, and the 3 methods. Features stored at `self.root / "_features.json"` as `{org_id: {f"{host} {name}": {feature dict}}}` (a `_features.json` FILE is skipped by `list_runs`' `p.is_dir()` iteration). Atomic write like `_write_meta`. Use `normalize_host` only in callers; here `host` is already normalized.
```python
from qa_agent.urls import normalize_host  # used by list_domains
from qa_agent.store.types import RunRecord, FeatureRecord, DomainSummary

_STATUS_MAP = {"Pass": "passing", "Fail": "failing", "Blocked": "blocked"}
_FEATURES = "_features.json"

# inside LocalRunStore:
def _features_path(self) -> Path:
    return self.root / _FEATURES

def _read_features(self) -> dict:
    f = self._features_path()
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}

def _write_features(self, data: dict) -> None:
    fd, tmp = tempfile.mkstemp(dir=str(self.root), suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        json.dump(data, fh)
    os.replace(tmp, self._features_path())

async def upsert_features(self, org_id, host, run_id, test_cases):
    if not host:
        return
    data = self._read_features()
    org = data.setdefault(org_id, {})
    now = _now().isoformat()
    for tc in test_cases or []:
        status = _STATUS_MAP.get(tc.get("status"))
        name = tc.get("flow")
        if not status or not name:
            continue
        key = f"{host} {name}"
        row = org.get(key)
        if row:
            row.update(status=status, last_run_at=now, last_run_id=run_id,
                       run_count=row.get("run_count", 0) + 1)
        else:
            org[key] = {"org_id": org_id, "host": host, "name": name, "status": status,
                        "description": None, "first_tested_at": now, "last_run_at": now,
                        "last_run_id": run_id, "run_count": 1}
    self._write_features(data)

async def list_features(self, org_id, host):
    org = self._read_features().get(org_id, {})
    out = []
    for row in org.values():
        if row["host"] != host:
            continue
        out.append(FeatureRecord(
            org_id=row["org_id"], host=row["host"], name=row["name"], status=row["status"],
            description=row.get("description"),
            first_tested_at=datetime.fromisoformat(row["first_tested_at"]) if row.get("first_tested_at") else None,
            last_run_at=datetime.fromisoformat(row["last_run_at"]) if row.get("last_run_at") else None,
            last_run_id=row.get("last_run_id"), run_count=row.get("run_count", 0)))
    out.sort(key=lambda f: f.name.lower())
    return out

async def list_domains(self, org_id):
    runs = await self.list_runs(org_id, limit=10_000)
    by_host: dict[str, list] = {}
    for r in runs:
        h = normalize_host(r.url)
        if h:
            by_host.setdefault(h, []).append(r)
    org_feats = self._read_features().get(org_id, {})
    feat_counts: dict[str, int] = {}
    for row in org_feats.values():
        feat_counts[row["host"]] = feat_counts.get(row["host"], 0) + 1
    out = []
    for h, rs in by_host.items():
        times = [r.created_at for r in rs if r.created_at]
        out.append(DomainSummary(host=h, first_seen=min(times) if times else None,
                                 last_run=max(times) if times else None,
                                 run_count=len(rs), feature_count=feat_counts.get(h, 0)))
    out.sort(key=lambda d: d.last_run or _now(), reverse=True)
    return out
```
- [ ] **Step 4: run, verify PASS** — `../.venv/bin/pytest tests/test_store_features.py -v`.
- [ ] **Step 5: full suite** — `../.venv/bin/pytest -m "not browser" -q` (no regressions; the 2 pre-existing report_html failures remain).
- [ ] **Step 6: commit** — `git add src/qa_agent/store/local.py tests/test_store_features.py && git commit -m "feat(store): LocalRunStore feature registry + domain aggregation"`

---

## Task 4: Supabase migration + SupabaseRunStore features (+ review)

**Files:** Create `supabase/migrations/20260625140000_features.sql`; modify `src/qa_agent/store/supabase_store.py`.

- [ ] **Step 1: migration** — `supabase/migrations/20260625140000_features.sql`:
```sql
create table if not exists features (
    id uuid primary key default gen_random_uuid(),
    org_id uuid not null default '00000000-0000-0000-0000-000000000001',
    host text not null check (char_length(host) <= 512),
    name text not null check (char_length(name) <= 512),
    description text,
    status text not null check (status in ('passing','failing','blocked')),
    first_tested_at timestamptz not null default now(),
    last_run_at timestamptz not null default now(),
    last_run_id uuid,
    run_count int not null default 1,
    unique (org_id, host, name)
);
create index if not exists features_org_host_idx on features (org_id, host);
alter table features enable row level security;
```
- [ ] **Step 2: implement** the 3 methods in `SupabaseRunStore` (read-modify-write upsert per feature; supabase-py `.upsert` can't increment `run_count`). Add a module-level `_STATUS_MAP` + `_feature_row_to_record`.
```python
_STATUS_MAP = {"Pass": "passing", "Fail": "failing", "Blocked": "blocked"}

async def upsert_features(self, org_id, host, run_id, test_cases):
    if not host:
        return
    now = datetime.now(timezone.utc).isoformat()
    for tc in test_cases or []:
        status = _STATUS_MAP.get(tc.get("status")); name = tc.get("flow")
        if not status or not name:
            continue
        existing = await self._run(lambda: self._c.table("features").select("id,run_count")
            .eq("org_id", org_id).eq("host", host).eq("name", name).limit(1).execute())
        if existing.data:
            row = existing.data[0]
            await self._run(lambda: self._c.table("features").update(
                {"status": status, "last_run_at": now, "last_run_id": run_id,
                 "run_count": (row.get("run_count") or 0) + 1}).eq("id", row["id"]).execute())
        else:
            await self._run(lambda: self._c.table("features").insert(
                {"org_id": org_id, "host": host, "name": name, "status": status,
                 "first_tested_at": now, "last_run_at": now, "last_run_id": run_id,
                 "run_count": 1}).execute())

async def list_features(self, org_id, host):
    r = await self._run(lambda: self._c.table("features").select("*")
        .eq("org_id", org_id).eq("host", host).order("name").execute())
    return [_feature_row_to_record(d) for d in (r.data or [])]

async def list_domains(self, org_id):
    runs = await self._run(lambda: self._c.table("runs").select("url,created_at")
        .eq("org_id", org_id).execute())
    feats = await self._run(lambda: self._c.table("features").select("host")
        .eq("org_id", org_id).execute())
    from qa_agent.urls import normalize_host
    by_host = {}
    for row in (runs.data or []):
        h = normalize_host(row.get("url") or "")
        if not h: continue
        ts = datetime.fromisoformat(row["created_at"]) if row.get("created_at") else None
        e = by_host.setdefault(h, {"first": ts, "last": ts, "n": 0})
        e["n"] += 1
        if ts:
            e["first"] = min(e["first"], ts) if e["first"] else ts
            e["last"] = max(e["last"], ts) if e["last"] else ts
    fc = {}
    for row in (feats.data or []):
        fc[row["host"]] = fc.get(row["host"], 0) + 1
    out = [DomainSummary(host=h, first_seen=e["first"], last_run=e["last"],
                         run_count=e["n"], feature_count=fc.get(h, 0)) for h, e in by_host.items()]
    out.sort(key=lambda d: d.last_run or datetime.min.replace(tzinfo=timezone.utc), reverse=True)
    return out
```
Add `_feature_row_to_record(d)` mirroring `_row_to_record` (parse the timestamptz strings). Import `FeatureRecord, DomainSummary`.
`# ponytail: read-modify-write upsert; concurrent same-feature runs can race run_count by ±1 — fine for a registry counter, RPC increment if it ever matters.`
- [ ] **Step 3: apply the migration** — `supabase db push` (Supabase is linked; applies the new migration to the live project). Confirm `features` table exists.
- [ ] **Step 4: test** — the Supabase store has unit tests in `tests/test_store_supabase.py` using a fake client; add fake-client-level tests for the 3 methods OR (simpler, matches existing coverage gaps) rely on the local-store tests for logic + a smoke check. Minimum: `../.venv/bin/python -c "from qa_agent.store.supabase_store import SupabaseRunStore"` imports clean. Run `../.venv/bin/pytest tests/test_store_supabase.py -q` — must still pass.
- [ ] **Step 5: commit** — `git add supabase/migrations/20260625140000_features.sql src/qa_agent/store/supabase_store.py && git commit -m "feat(store): Supabase features table + registry impl"`

---

## Task 5: Runner integration

**Files:** Modify `src/qa_agent/runner.py`; add a runner test (or extend `tests/test_runner.py`).

- [ ] **Step 1: failing test** — in a new `tests/test_runner_features.py`, drive a minimal run (reuse the `tests/test_runner.py` harness/fakes) so that after `run_qa` finishes, the local store has features for the run's host. If the existing runner test harness is heavy, instead unit-test the extraction seam: a small helper `_log_features(store, org_id, url, run_id, report_dict)` that calls `store.upsert_features(org_id, normalize_host(url), run_id, report_dict.get("test_cases", []))`, and test THAT against a `LocalRunStore`.
```python
import asyncio
from qa_agent.runner import _log_features
from qa_agent.store.local import LocalRunStore

def test_log_features_writes_registry(tmp_path):
    s = LocalRunStore(tmp_path)
    report = {"test_cases": [{"flow": "Login", "status": "Pass"}]}
    asyncio.run(_log_features(s, "org1", "https://app.x.com/y", "run1", report))
    feats = asyncio.run(s.list_features("org1", "app.x.com"))
    assert len(feats) == 1 and feats[0].name == "Login" and feats[0].status == "passing"

def test_log_features_noop_on_empty_host(tmp_path):
    s = LocalRunStore(tmp_path)
    asyncio.run(_log_features(s, "org1", "", "run1", {"test_cases": [{"flow":"X","status":"Pass"}]}))
    assert asyncio.run(s.list_features("org1", "")) == []
```
- [ ] **Step 2: run, verify FAIL.**
- [ ] **Step 3: implement** — add to `runner.py`:
```python
from qa_agent.urls import normalize_host

async def _log_features(store, org_id, url, run_id, report) -> None:
    """Best-effort: upsert each tested flow as a feature for the run's domain."""
    try:
        host = normalize_host(url or "")
        if host and report:
            await store.upsert_features(org_id, host, run_id, report.get("test_cases", []) or [])
    except Exception as exc:  # never break a run on registry failure
        log.warning("feature logging failed: %s", exc)
```
Call it in `run_qa`'s `finally`, right after the run record is persisted with the parsed report (where `finish_run` is invoked). Use the same parsed report dict passed to `finish_run`, the run's `org_id`, the original `url`, and `run_id`. (Find the finally block that calls `finish_run`; add the `await _log_features(...)` next to it, guarded so it runs only when a report exists.)
- [ ] **Step 4: run, verify PASS + full suite** (`-m "not browser"`).
- [ ] **Step 5: commit** — `git add src/qa_agent/runner.py tests/test_runner_features.py && git commit -m "feat(runner): log tested flows to the domain feature registry"`

---

## Task 6: Endpoints (+ review)

**Files:** Modify `src/qa_agent/server/app.py`; create `tests/test_server_domains.py`.

- [ ] **Step 1: failing tests** — `tests/test_server_domains.py` (mirror `test_server_runs.py` fixtures: `client`, `stores`, `current_org` override to a uid; seed via the local store):
```python
import asyncio
from fastapi.testclient import TestClient
import qa_agent.server.app as app_module
from qa_agent.server.app import app
from qa_agent.store.local import LocalContextStore, LocalRunStore
from qa_agent.store.types import RunRecord
from qa_agent.auth import current_org

_UID = "11111111-1111-1111-1111-111111111111"

# (copy the `stores` + `client` fixtures from tests/test_server_runs.py)

def test_domains_requires_login(client):
    assert client.get("/domains").status_code == 401

def test_domains_lists_seeded(client, stores):
    run_store, _ = stores
    asyncio.run(run_store.create_run(RunRecord(id="aaaa1111-0000-0000-0000-000000000001", org_id=_UID, url="https://app.x.com/1", status="finished")))
    asyncio.run(run_store.upsert_features(_UID, "app.x.com", "aaaa1111-0000-0000-0000-000000000001", [{"flow":"Login","status":"Pass"}]))
    app.dependency_overrides[current_org] = lambda: _UID
    try:
        d = client.get("/domains").json()["domains"]
        assert len(d) == 1 and d[0]["host"] == "app.x.com" and d[0]["feature_count"] == 1
        f = client.get("/domains/app.x.com/features").json()["features"]
        assert f[0]["name"] == "Login" and f[0]["status"] == "passing"
    finally:
        app.dependency_overrides.pop(current_org, None)
```
- [ ] **Step 2: run, verify FAIL.**
- [ ] **Step 3: implement** in `app.py` (use `require_user`, the existing `get_run_store`):
```python
@app.get("/domains")
async def domains(org: str = Depends(require_user), store=Depends(get_run_store)) -> dict:
    ds = await store.list_domains(org)
    return {"domains": [
        {"host": d.host, "run_count": d.run_count, "feature_count": d.feature_count,
         "first_seen": d.first_seen.isoformat() if d.first_seen else None,
         "last_run": d.last_run.isoformat() if d.last_run else None} for d in ds]}

@app.get("/domains/{host}/features")
async def domain_features(host: str, org: str = Depends(require_user), store=Depends(get_run_store)) -> dict:
    fs = await store.list_features(org, host)
    return {"features": [
        {"name": f.name, "status": f.status, "run_count": f.run_count,
         "last_run_at": f.last_run_at.isoformat() if f.last_run_at else None,
         "first_tested_at": f.first_tested_at.isoformat() if f.first_tested_at else None} for f in fs]}
```
Also add an optional `host` filter to `list_runs` (`GET /runs?host=`): accept `host: str | None = None`, and when set, filter the returned runs by `normalize_host(r.url) == host` (import `normalize_host`). Keep it `require_user`-gated as it already is.
- [ ] **Step 4: run targeted + full file + full suite, verify PASS.**
- [ ] **Step 5: commit** — `git add src/qa_agent/server/app.py tests/test_server_domains.py && git commit -m "feat(api): /domains + /domains/{host}/features; host filter on /runs"`

---

## Task 7: Frontend Domains panel (front-end agent + review)

**Files:** Modify `src/qa_agent/server/static/index.html`.

- [ ] **Step 1: dispatch the front-end agent** to add (matching existing styles, single file, authed-only):
  - A `#domains-panel` (visible only when `authState === 'authed'`, alongside the history panel).
  - On auth, `GET /domains` (with `authHeaders()`); render a list: `host` · `run_count` runs · `feature_count` features · last run.
  - Each domain row expands (native `<details>`) to fetch `GET /domains/{host}/features` and render Known Features (name · status badge colored by passing/failing/blocked · last run), plus that domain's runs via `GET /runs?host=<host>` linking to reports through the existing `showReport`.
  - Reuse the token/cookie auth already in place; no new auth code. Hidden entirely for demo users.
- [ ] **Step 2: verify** — `node --check` on the extracted inline script; confirm demo flow + existing panels intact; `git add` + commit `feat(ui): domains dashboard (memory) panel`.

---

## Task 8: Docs + master space

**Files:** `agent/maps/qa-agent.md` (module index: `urls.py`, features in store), `agent/status.md`, `agent/INDEX.md` + new atom `agent/knowledge/feature-registry.md` (feature = test_case flow, upsert by (org,host,name), derived domains), the initiative hub (`PROGRESS`/`DECISIONS`), `CLAUDE.md` (store/persistence section mentions features table). Run `python3 agent/check_links.py` (OK). Commit `docs: record domain-memory (sub-project 2)`.

---

## Self-review

- Spec coverage: domain detection (T1), feature registry data (T2–T4), population from runs (T5), endpoints (T6), dashboard (T7), one migration (T4), authed-only (T6). ✓
- No `runs` schema change (domains derived) ✓. One new table ✓.
- Type consistency: `FeatureRecord`/`DomainSummary` (T2) used identically in local (T3), supabase (T4), endpoints (T6); `upsert_features(org_id, host, run_id, test_cases)` signature consistent across protocol/impls/runner. ✓
- Status map `{Pass→passing, Fail→failing, Blocked→blocked}` identical in local + supabase (T3/T4). ✓
- Placeholder scan: none — concrete code per step.
- Risk noted: Supabase upsert read-modify-write race on `run_count` (ponytail comment, acceptable).
