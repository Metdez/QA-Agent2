# Railway + Supabase Deploy — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Take qa-agent online on Railway (Docker) with Supabase (Postgres + Storage) persistence, building the seams for future auth and horizontal scale without building login.

**Architecture:** Two async storage protocols (`RunStore`, `ContextStore`) with Local (filesystem, default, offline tests) and Supabase implementations, selected by config. The runner persists events/artifacts through the store; the FastAPI app injects the store via `app.state` in a lifespan and scopes every read by `org_id` (a no-op `DEFAULT_ORG_ID` today). A `RunDispatcher` interface, read-through SSE, and a concurrency semaphore make scale additive.

**Tech Stack:** Python 3.12 (Playwright base image), FastAPI, Uvicorn, DeepAgents/LangGraph, Playwright 1.60.0, supabase-py, anyio, pydantic-settings, Supabase CLI.

**Spec:** `docs/superpowers/specs/2026-06-24-railway-supabase-deploy-design.md`

---

## File structure

| Path | Responsibility | Action |
|------|----------------|--------|
| `src/qa_agent/store/__init__.py` | Re-export protocols + types + factory | Create |
| `src/qa_agent/store/types.py` | `RunRecord` dataclass | Create |
| `src/qa_agent/store/base.py` | `RunStore`, `ContextStore` protocols | Create |
| `src/qa_agent/store/local.py` | `LocalRunStore`, `LocalContextStore` | Create |
| `src/qa_agent/store/supabase_store.py` | `SupabaseRunStore`, `SupabaseContextStore` | Create |
| `src/qa_agent/store/factory.py` | `build_stores(settings)` selects impl | Create |
| `src/qa_agent/auth.py` | `DEFAULT_ORG_ID`, `current_org()` | Create |
| `src/qa_agent/dispatcher.py` | `RunDispatcher`, `LocalDispatcher` | Create |
| `src/qa_agent/net_guard.py` | SSRF host allowlist for URLs | Create |
| `src/qa_agent/config.py` | Supabase settings, `get_settings()` cache | Modify |
| `src/qa_agent/secrets.py` | redact `email_password` + `username` | Modify |
| `src/qa_agent/runner.py` | persist via store inside `_emit`; SSRF guard | Modify |
| `src/qa_agent/server/app.py` | lifespan, store DI, org-scoped reads, `/runs`, `/health`, exc handler, HSTS | Modify |
| `src/qa_agent/__main__.py` | graceful shutdown timeout | Modify |
| `supabase/migrations/20260624120000_runs.sql` | `runs` + `org_context` schema | Create |
| `supabase/seed.sql` | seed `DEFAULT_ORG_ID` row | Create |
| `Dockerfile` | Playwright base, pinned, COPY src | Modify |
| `railway.json` | builder, watchPatterns, healthcheck | Create |
| `requirements.txt` | pin everything | Modify |
| `.env.example` | Supabase vars | Modify |
| `tests/test_store_local.py` | Local store tests | Create |
| `tests/test_auth.py` | auth seam test | Create |
| `tests/test_net_guard.py` | SSRF guard tests | Create |
| `tests/test_server_runs.py` | `/runs`, `/health`, exc handler tests | Create |
| `tests/test_secrets.py` | redaction tests | Modify/Create |

### Core interfaces (defined once, referenced everywhere)

```python
# src/qa_agent/store/types.py
from dataclasses import dataclass
from datetime import datetime


@dataclass
class RunRecord:
    id: str                       # uuid hex (thread_id), app-generated
    org_id: str                   # uuid string
    url: str
    brief: str | None = None
    status: str = "running"       # 'running' | 'finished' | 'error'
    summary: str | None = None
    passed: int | None = None
    total: int | None = None
    defect_count: int | None = None
    report: dict | None = None
    created_at: datetime | None = None
    finished_at: datetime | None = None
```

```python
# src/qa_agent/store/base.py
from typing import Protocol, runtime_checkable

from qa_agent.store.types import RunRecord


@runtime_checkable
class RunStore(Protocol):
    async def create_run(self, rec: RunRecord) -> None: ...
    async def finish_run(self, run_id: str, *, status: str, report: dict | None) -> None: ...
    async def get_run(self, org_id: str, run_id: str) -> RunRecord | None: ...
    async def list_runs(self, org_id: str, limit: int = 50) -> list[RunRecord]: ...
    async def sweep_orphans(self) -> int: ...                       # running -> error on boot
    async def append_event(self, run_id: str, event: dict) -> None: ...
    async def get_events(self, org_id: str, run_id: str) -> list[dict]: ...
    async def save_artifact(self, org_id: str, run_id: str, name: str,
                            data: bytes, content_type: str) -> None: ...
    async def artifact_bytes(self, org_id: str, run_id: str, name: str) -> bytes | None: ...


@runtime_checkable
class ContextStore(Protocol):
    async def load_context(self, org_id: str) -> str: ...
    async def save_context(self, org_id: str, text: str) -> None: ...
```

All store methods are `async`. Local impls do sync filesystem work inside `async def` (fast, fine). Supabase impls wrap every sync `supabase-py` call in `anyio.to_thread.run_sync` so the event loop never blocks.

---

## Phase A — Foundations

### Task 1: Pin dependencies

**Files:**
- Modify: `requirements.txt`

- [ ] **Step 1: Replace unpinned requirements with pinned versions**

```
deepagents==0.0.7
langchain-openai==0.2.14
playwright==1.60.0
fastapi==0.115.6
uvicorn[standard]==0.34.0
sse-starlette==2.1.3
pydantic==2.10.4
pydantic-settings==2.7.0
Pillow==11.0.0
python-dotenv==1.0.1
supabase==2.10.0
anyio==4.7.0
pytest==8.3.4
pytest-asyncio==0.25.0
httpx==0.28.1
```

> Versions: match `playwright==1.60.0` to the Docker base image tag exactly. Confirm each pin resolves with `../.venv/bin/pip install -r requirements.txt`; bump any that conflict and re-pin. `deepagents` version: run `../.venv/bin/pip show deepagents` and pin the installed version.

- [ ] **Step 2: Verify install resolves**

Run: `../.venv/bin/pip install -r requirements.txt`
Expected: completes with no dependency-conflict errors.

- [ ] **Step 3: Commit**

```bash
git add requirements.txt
git commit -m "build: pin all dependencies (playwright matched to base image)"
```

---

### Task 2: Supabase settings + cached `get_settings()`

**Files:**
- Modify: `src/qa_agent/config.py`
- Modify: `.env.example`

- [ ] **Step 1: Add Supabase fields + a cached factory to config.py**

Append these fields inside `class Settings` (after `allow_outbound`):

```python
    supabase_url: str = Field(default="", validation_alias="SUPABASE_URL")
    supabase_service_role_key: str = Field(default="", validation_alias="SUPABASE_SERVICE_ROLE_KEY")
    supabase_anon_key: str = Field(default="", validation_alias="SUPABASE_ANON_KEY")
    supabase_bucket: str = Field(default="qa-artifacts", validation_alias="QA_SUPABASE_BUCKET")
    max_concurrent_runs: int = Field(default=2, validation_alias="QA_MAX_CONCURRENT_RUNS")

    @property
    def use_supabase(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)
```

Add at the end of the file:

```python
from functools import lru_cache


@lru_cache
def get_settings() -> Settings:
    """Process-lifetime singleton; avoids re-reading .env on every request."""
    return Settings()
```

- [ ] **Step 2: Add Supabase vars to `.env.example`**

Append:

```
# Persistence (optional locally; required in production). When SUPABASE_URL and
# SUPABASE_SERVICE_ROLE_KEY are set, runs persist to Supabase; otherwise local disk.
# SUPABASE_URL=https://<ref>.supabase.co
# SUPABASE_SERVICE_ROLE_KEY=ey...
# SUPABASE_ANON_KEY=ey...
# QA_SUPABASE_BUCKET=qa-artifacts
# QA_MAX_CONCURRENT_RUNS=2
```

- [ ] **Step 3: Verify settings load**

Run: `PYTHONPATH=src ../.venv/bin/python -c "from qa_agent.config import get_settings; s=get_settings(); print(s.use_supabase, s.supabase_bucket, s.max_concurrent_runs)"`
Expected: `False qa-artifacts 2`

- [ ] **Step 4: Commit**

```bash
git add src/qa_agent/config.py .env.example
git commit -m "feat(config): add Supabase settings + cached get_settings()"
```

---

## Phase B — Store protocols + Local implementations

### Task 3: Store types + protocols

**Files:**
- Create: `src/qa_agent/store/types.py`
- Create: `src/qa_agent/store/base.py`
- Create: `src/qa_agent/store/__init__.py`

- [ ] **Step 1: Create `types.py`** — paste the `RunRecord` dataclass from the "Core interfaces" section above.

- [ ] **Step 2: Create `base.py`** — paste the `RunStore` + `ContextStore` protocols from the "Core interfaces" section above.

- [ ] **Step 3: Create `__init__.py`**

```python
from qa_agent.store.base import ContextStore, RunStore
from qa_agent.store.types import RunRecord

__all__ = ["ContextStore", "RunStore", "RunRecord"]
```

- [ ] **Step 4: Verify import**

Run: `PYTHONPATH=src ../.venv/bin/python -c "from qa_agent.store import RunStore, ContextStore, RunRecord; print('ok')"`
Expected: `ok`

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/store/__init__.py src/qa_agent/store/types.py src/qa_agent/store/base.py
git commit -m "feat(store): RunStore/ContextStore protocols + RunRecord"
```

---

### Task 4: `LocalRunStore`

**Files:**
- Create: `src/qa_agent/store/local.py`
- Test: `tests/test_store_local.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_store_local.py
import pytest

from qa_agent.store import RunRecord, RunStore
from qa_agent.store.local import LocalRunStore

ORG = "00000000-0000-0000-0000-000000000001"


@pytest.fixture
def store(tmp_path):
    return LocalRunStore(tmp_path)


async def test_create_get_run_round_trips(store):
    assert isinstance(store, RunStore)
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test", status="running"))
    rec = await store.get_run(ORG, "abc")
    assert rec is not None and rec.url == "https://x.test" and rec.status == "running"
    assert rec.created_at is not None


async def test_get_run_wrong_org_returns_none(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    assert await store.get_run("other-org", "abc") is None


async def test_finish_run_sets_status_and_report(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    await store.finish_run("abc", status="finished",
                           report={"summary": "ok", "passed": 1, "total": 1, "defects": []})
    rec = await store.get_run(ORG, "abc")
    assert rec.status == "finished" and rec.summary == "ok"
    assert rec.passed == 1 and rec.total == 1 and rec.defect_count == 0
    assert rec.finished_at is not None


async def test_list_runs_newest_first(store):
    await store.create_run(RunRecord(id="a", org_id=ORG, url="https://1.test"))
    await store.create_run(RunRecord(id="b", org_id=ORG, url="https://2.test"))
    runs = await store.list_runs(ORG)
    assert [r.id for r in runs] == ["b", "a"]


async def test_append_and_get_events(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    await store.append_event("abc", {"type": "message", "content": "hi"})
    await store.append_event("abc", {"type": "tool", "name": "snapshot"})
    evs = await store.get_events(ORG, "abc")
    assert len(evs) == 2 and evs[0]["content"] == "hi"


async def test_save_and_read_artifact(store):
    await store.create_run(RunRecord(id="abc", org_id=ORG, url="https://x.test"))
    await store.save_artifact(ORG, "abc", "step-001.png", b"\x89PNG", "image/png")
    assert await store.artifact_bytes(ORG, "abc", "step-001.png") == b"\x89PNG"


async def test_sweep_orphans_marks_running_as_error(store):
    await store.create_run(RunRecord(id="a", org_id=ORG, url="https://1.test", status="running"))
    await store.create_run(RunRecord(id="b", org_id=ORG, url="https://2.test", status="finished"))
    n = await store.sweep_orphans()
    assert n == 1
    assert (await store.get_run(ORG, "a")).status == "error"
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_store_local.py -x`
Expected: FAIL — `ModuleNotFoundError: qa_agent.store.local`

- [ ] **Step 3: Implement `LocalRunStore`**

```python
# src/qa_agent/store/local.py
import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from qa_agent.store.types import RunRecord

_META = "run.json"
_EVENTS = "events.jsonl"


def _now() -> datetime:
    return datetime.now(timezone.utc)


class LocalRunStore:
    """Filesystem-backed run store. One directory per run under `root/<run_id>/`."""

    def __init__(self, root: Path):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def _dir(self, run_id: str) -> Path:
        return self.root / run_id

    def _write_meta(self, rec: RunRecord) -> None:
        d = self._dir(rec.id)
        d.mkdir(parents=True, exist_ok=True)
        payload = {
            "id": rec.id, "org_id": rec.org_id, "url": rec.url, "brief": rec.brief,
            "status": rec.status, "summary": rec.summary, "passed": rec.passed,
            "total": rec.total, "defect_count": rec.defect_count, "report": rec.report,
            "created_at": rec.created_at.isoformat() if rec.created_at else None,
            "finished_at": rec.finished_at.isoformat() if rec.finished_at else None,
        }
        fd, tmp = tempfile.mkstemp(dir=str(d), suffix=".tmp")
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(payload, fh)
        os.replace(tmp, d / _META)

    def _read_meta(self, run_id: str) -> RunRecord | None:
        f = self._dir(run_id) / _META
        if not f.exists():
            return None
        d = json.loads(f.read_text(encoding="utf-8"))
        return RunRecord(
            id=d["id"], org_id=d["org_id"], url=d["url"], brief=d.get("brief"),
            status=d["status"], summary=d.get("summary"), passed=d.get("passed"),
            total=d.get("total"), defect_count=d.get("defect_count"), report=d.get("report"),
            created_at=datetime.fromisoformat(d["created_at"]) if d.get("created_at") else None,
            finished_at=datetime.fromisoformat(d["finished_at"]) if d.get("finished_at") else None,
        )

    async def create_run(self, rec: RunRecord) -> None:
        if rec.created_at is None:
            rec.created_at = _now()
        self._write_meta(rec)

    async def finish_run(self, run_id: str, *, status: str, report: dict | None) -> None:
        rec = self._read_meta(run_id)
        if rec is None:
            return
        rec.status = status
        rec.finished_at = _now()
        if report is not None:
            rec.report = report
            rec.summary = report.get("summary")
            rec.passed = report.get("passed")
            rec.total = report.get("total")
            rec.defect_count = len(report.get("defects", []) or [])
        self._write_meta(rec)

    async def get_run(self, org_id: str, run_id: str) -> RunRecord | None:
        rec = self._read_meta(run_id)
        return rec if rec and rec.org_id == org_id else None

    async def list_runs(self, org_id: str, limit: int = 50) -> list[RunRecord]:
        recs = [self._read_meta(p.name) for p in self.root.iterdir() if p.is_dir()]
        recs = [r for r in recs if r and r.org_id == org_id]
        recs.sort(key=lambda r: r.created_at or _now(), reverse=True)
        return recs[:limit]

    async def sweep_orphans(self) -> int:
        n = 0
        for p in self.root.iterdir():
            if not p.is_dir():
                continue
            rec = self._read_meta(p.name)
            if rec and rec.status == "running":
                await self.finish_run(rec.id, status="error", report=None)
                n += 1
        return n

    async def append_event(self, run_id: str, event: dict) -> None:
        d = self._dir(run_id)
        d.mkdir(parents=True, exist_ok=True)
        with (d / _EVENTS).open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(event, default=str) + "\n")

    async def get_events(self, org_id: str, run_id: str) -> list[dict]:
        if await self.get_run(org_id, run_id) is None:
            return []
        f = self._dir(run_id) / _EVENTS
        if not f.exists():
            return []
        return [json.loads(line) for line in f.read_text(encoding="utf-8").splitlines() if line]

    async def save_artifact(self, org_id: str, run_id: str, name: str,
                            data: bytes, content_type: str) -> None:
        d = self._dir(run_id)
        d.mkdir(parents=True, exist_ok=True)
        (d / name).write_bytes(data)

    async def artifact_bytes(self, org_id: str, run_id: str, name: str) -> bytes | None:
        if await self.get_run(org_id, run_id) is None:
            return None
        f = self._dir(run_id) / name
        return f.read_bytes() if f.exists() else None
```

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_store_local.py -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/store/local.py tests/test_store_local.py
git commit -m "feat(store): LocalRunStore (filesystem, offline-testable)"
```

---

### Task 5: `LocalContextStore`

**Files:**
- Modify: `src/qa_agent/store/local.py`
- Test: `tests/test_store_local.py`

- [ ] **Step 1: Add the failing test** (append to `tests/test_store_local.py`)

```python
from qa_agent.store.local import LocalContextStore


async def test_context_store_round_trips(tmp_path):
    cs = LocalContextStore(tmp_path / "ctx")
    assert await cs.load_context(ORG) == ""          # empty default, never errors
    await cs.save_context(ORG, "Product facts here")
    assert await cs.load_context(ORG) == "Product facts here"


async def test_context_store_isolated_per_org(tmp_path):
    cs = LocalContextStore(tmp_path / "ctx")
    await cs.save_context(ORG, "org-one")
    assert await cs.load_context("other") == ""
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_store_local.py::test_context_store_round_trips -x`
Expected: FAIL — `ImportError: cannot import name 'LocalContextStore'`

- [ ] **Step 3: Implement `LocalContextStore`** (append to `local.py`)

```python
_MAX_CONTEXT_BYTES = 16 * 1024  # single source: keep equal to context_store.MAX_CONTEXT_BYTES


class LocalContextStore:
    """Per-org master context as `root/<org_id>.md`, atomic write, 16 KB cap."""

    def __init__(self, root: Path):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, org_id: str) -> Path:
        return self.root / f"{org_id}.md"

    async def load_context(self, org_id: str) -> str:
        try:
            text = self._path(org_id).read_text(encoding="utf-8")
        except FileNotFoundError:
            return ""
        except Exception:
            return ""
        encoded = text.encode("utf-8")
        if len(encoded) > _MAX_CONTEXT_BYTES:
            text = encoded[:_MAX_CONTEXT_BYTES].decode("utf-8", errors="ignore")
        return text

    async def save_context(self, org_id: str, text: str) -> None:
        path = self._path(org_id)
        fd, tmp = tempfile.mkstemp(dir=str(self.root), suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(text)
            os.replace(tmp, path)
        except Exception:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise
```

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_store_local.py -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/store/local.py tests/test_store_local.py
git commit -m "feat(store): LocalContextStore (per-org, atomic, capped)"
```

---

## Phase C — Auth seam

### Task 6: `auth.py`

**Files:**
- Create: `src/qa_agent/auth.py`
- Test: `tests/test_auth.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_auth.py
from uuid import UUID

from qa_agent.auth import DEFAULT_ORG_ID, current_org


async def test_default_org_is_a_real_uuid():
    UUID(DEFAULT_ORG_ID)  # raises if not a valid uuid


async def test_current_org_returns_default():
    assert await current_org() == DEFAULT_ORG_ID
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_auth.py -x`
Expected: FAIL — `ModuleNotFoundError: qa_agent.auth`

- [ ] **Step 3: Implement `auth.py`**

```python
# src/qa_agent/auth.py
"""Auth seam. Today every request maps to a single default org; no login.

When Supabase Auth lands, replace `current_org`'s body with JWT verification that
reads org_id from the token claims. Endpoint signatures do not change."""

DEFAULT_ORG_ID = "00000000-0000-0000-0000-000000000001"


async def current_org() -> str:
    """FastAPI dependency. Returns the tenant for this request."""
    return DEFAULT_ORG_ID
```

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_auth.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/auth.py tests/test_auth.py
git commit -m "feat(auth): org seam (current_org -> DEFAULT_ORG_ID, no login)"
```

---

## Phase D — Security non-gate fixes (small, independent, land early)

### Task 7: Redact mailbox password + username

**Files:**
- Modify: `src/qa_agent/secrets.py`
- Test: `tests/test_secrets.py`

- [ ] **Step 1: Read `secrets.py`** to see the current `Credentials` dataclass and `redact()`. Note the exact field names before editing.

- [ ] **Step 2: Write the failing test**

```python
# tests/test_secrets.py  (create if absent; otherwise append)
from qa_agent.secrets import Credentials, redact


def test_redact_hides_app_password():
    creds = Credentials("user@corp.com", "s3cret-pw")
    assert "s3cret-pw" not in redact("logging in with s3cret-pw", creds)


def test_redact_hides_username():
    creds = Credentials("user@corp.com", "s3cret-pw")
    assert "user@corp.com" not in redact("typed user@corp.com", creds)


def test_redact_hides_mailbox_password():
    creds = Credentials("user@corp.com", "s3cret-pw")
    out = redact("mailbox auth mb-pw-123", creds, email_password="mb-pw-123")
    assert "mb-pw-123" not in out
```

- [ ] **Step 3: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_secrets.py -x`
Expected: FAIL on the username and/or mailbox assertions.

- [ ] **Step 4: Update `redact()`** to also scrub `username` and an optional `email_password`. Keep the existing password logic; add:

```python
def redact(text: str, creds: "Credentials | None", email_password: str | None = None) -> str:
    if not text:
        return text
    out = text
    if creds is not None:
        if creds.password:
            out = out.replace(creds.password, "***")
        if creds.username:
            out = out.replace(creds.username, "***")
    if email_password:
        out = out.replace(email_password, "***")
    return out
```

> Adjust attribute names to match the actual `Credentials` fields seen in Step 1. If callers pass `redact(s, creds)` positionally, the new optional arg is backward-compatible.

- [ ] **Step 5: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_secrets.py -v`
Expected: all PASS.

- [ ] **Step 6: Grep for `redact(` callers** and pass `email_password=` where a mailbox password is in scope (e.g. the email-2FA path in `browser/`):

Run: `grep -rn "redact(" src/`
Then thread `email_password=` into call sites that handle the mailbox.

- [ ] **Step 7: Commit**

```bash
git add src/qa_agent/secrets.py tests/test_secrets.py
git commit -m "fix(secrets): redact username + mailbox password from logs/events"
```

---

### Task 8: SSRF host guard

**Files:**
- Create: `src/qa_agent/net_guard.py`
- Modify: `src/qa_agent/runner.py` (`_normalize_url`)
- Test: `tests/test_net_guard.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_net_guard.py
import pytest

from qa_agent.net_guard import BlockedHostError, assert_public_url


@pytest.mark.parametrize("url", [
    "http://169.254.169.254/latest/meta-data/",
    "http://127.0.0.1:8000/",
    "http://localhost/admin",
    "http://10.0.0.5/",
    "http://192.168.1.1/",
    "http://foo.railway.internal/",
])
def test_blocks_internal_and_metadata(url):
    with pytest.raises(BlockedHostError):
        assert_public_url(url)


@pytest.mark.parametrize("url", [
    "https://www.enlaye.dev/x",
    "https://app.example.com/dashboard",
])
def test_allows_public(url):
    assert_public_url(url)  # no raise
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_net_guard.py -x`
Expected: FAIL — `ModuleNotFoundError: qa_agent.net_guard`

- [ ] **Step 3: Implement `net_guard.py`**

```python
# src/qa_agent/net_guard.py
"""Block the agent's browser from reaching internal/metadata hosts (SSRF defense).
Independent of auth: an open /run must not be a proxy into cloud infra."""
import ipaddress
import socket
from urllib.parse import urlparse


class BlockedHostError(ValueError):
    pass


def assert_public_url(url: str) -> None:
    host = (urlparse(url).hostname or "").lower()
    if not host:
        raise BlockedHostError("no host in url")
    if host == "localhost" or host.endswith(".railway.internal") or host.endswith(".internal"):
        raise BlockedHostError(f"blocked host: {host}")
    # Resolve and reject private / loopback / link-local / reserved ranges.
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror:
        return  # unresolvable here; Playwright will fail naturally, not our concern
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if (ip.is_private or ip.is_loopback or ip.is_link_local
                or ip.is_reserved or ip.is_multicast or ip.is_unspecified):
            raise BlockedHostError(f"blocked non-public address for {host}: {ip}")
```

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_net_guard.py -v`
Expected: all PASS.

- [ ] **Step 5: Call the guard in `runner.py`** — in `_normalize_url`, after the scheme is forced, add the check. Edit `_normalize_url` to:

```python
def _normalize_url(url: str) -> str:
    url = url.strip()
    if url and not url.startswith(("http://", "https://")):
        url = "https://" + url
    assert_public_url(url)  # raises BlockedHostError on internal/metadata hosts
    return url
```

Add the import at the top of `runner.py`: `from qa_agent.net_guard import assert_public_url`.

- [ ] **Step 6: Run the runner unit tests** to confirm nothing regressed.

Run: `../.venv/bin/pytest tests/test_runner.py -v`
Expected: PASS (or update any test that fed a localhost URL to expect `BlockedHostError`).

- [ ] **Step 7: Commit**

```bash
git add src/qa_agent/net_guard.py src/qa_agent/runner.py tests/test_net_guard.py
git commit -m "fix(security): block SSRF to internal/metadata hosts in /run"
```

---

## Phase E — Dispatcher + store factory

### Task 9: `RunDispatcher`

**Files:**
- Create: `src/qa_agent/dispatcher.py`
- Test: `tests/test_dispatcher.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_dispatcher.py
import asyncio

from qa_agent.dispatcher import LocalDispatcher


async def test_local_dispatcher_runs_coro_and_caps_concurrency():
    started, peak, active = [], 0, 0
    disp = LocalDispatcher(max_concurrent=2)
    lock = asyncio.Lock()

    async def job(n):
        nonlocal peak, active
        async with lock:
            active += 1
            peak = max(peak, active)
        await asyncio.sleep(0.02)
        async with lock:
            active -= 1
        started.append(n)

    await asyncio.gather(*(disp.enqueue(job(i)) for i in range(5)))
    assert sorted(started) == [0, 1, 2, 3, 4]
    assert peak <= 2  # semaphore held the line
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_dispatcher.py -x`
Expected: FAIL — `ModuleNotFoundError: qa_agent.dispatcher`

- [ ] **Step 3: Implement `dispatcher.py`**

```python
# src/qa_agent/dispatcher.py
"""Run-launch seam. LocalDispatcher runs jobs in-process under a concurrency cap.
Later: a QueueDispatcher pushes to Postgres (SELECT ... FOR UPDATE SKIP LOCKED) and
a separate worker pops them. Same enqueue() call site."""
import asyncio
from typing import Awaitable


class LocalDispatcher:
    def __init__(self, max_concurrent: int = 2):
        self._sem = asyncio.Semaphore(max_concurrent)
        self._tasks: set[asyncio.Task] = set()

    async def enqueue(self, coro: Awaitable[None]) -> None:
        async def _guarded():
            async with self._sem:
                await coro
        task = asyncio.create_task(_guarded())
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
```

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_dispatcher.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/dispatcher.py tests/test_dispatcher.py
git commit -m "feat(dispatcher): LocalDispatcher with concurrency cap (queue seam)"
```

---

### Task 10: Store factory

**Files:**
- Create: `src/qa_agent/store/factory.py`
- Test: `tests/test_store_local.py` (append)

- [ ] **Step 1: Write the failing test** (append to `tests/test_store_local.py`)

```python
from qa_agent.config import Settings
from qa_agent.store.factory import build_stores
from qa_agent.store.local import LocalContextStore, LocalRunStore


def test_factory_uses_local_when_no_supabase(tmp_path):
    settings = Settings(artifacts_dir=tmp_path, supabase_url="")
    run_store, ctx_store = build_stores(settings)
    assert isinstance(run_store, LocalRunStore)
    assert isinstance(ctx_store, LocalContextStore)
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_store_local.py::test_factory_uses_local_when_no_supabase -x`
Expected: FAIL — `ModuleNotFoundError: qa_agent.store.factory`

- [ ] **Step 3: Implement `factory.py`**

```python
# src/qa_agent/store/factory.py
from qa_agent.config import Settings
from qa_agent.store.base import ContextStore, RunStore
from qa_agent.store.local import LocalContextStore, LocalRunStore


def build_stores(settings: Settings) -> tuple[RunStore, ContextStore]:
    if settings.use_supabase:
        from qa_agent.store.supabase_store import SupabaseContextStore, SupabaseRunStore
        run_store: RunStore = SupabaseRunStore(settings)
        ctx_store: ContextStore = SupabaseContextStore(settings)
    else:
        run_store = LocalRunStore(settings.artifacts_dir)
        ctx_store = LocalContextStore(settings.artifacts_dir / "_context")
    assert isinstance(run_store, RunStore)
    assert isinstance(ctx_store, ContextStore)
    return run_store, ctx_store
```

> The Supabase import is lazy so the local/test path never imports `supabase`.

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_store_local.py -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/store/factory.py tests/test_store_local.py
git commit -m "feat(store): build_stores factory (local default, lazy supabase)"
```

---

## Phase F — Wire the runner to the store

### Task 11: Persist runs/events/artifacts via the store inside the runner

**Files:**
- Modify: `src/qa_agent/runner.py`
- Test: `tests/test_runner.py` (append)

**Design:** `run_qa` gains `run_store`, `context_store`, and `org_id` params (keyword, defaulted so existing callers/tests still work via a local fallback). `_emit` becomes the single persistence owner: it appends each event to the store. Screenshots and the final report are saved through the store. Master context loads from `context_store`.

- [ ] **Step 1: Write the failing test** (append to `tests/test_runner.py`)

```python
async def test_run_qa_persists_run_and_events_to_store(tmp_path, monkeypatch):
    from qa_agent.config import Settings
    from qa_agent.store.local import LocalContextStore, LocalRunStore
    from qa_agent.auth import DEFAULT_ORG_ID
    import qa_agent.runner as runner

    run_store = LocalRunStore(tmp_path / "runs")
    ctx_store = LocalContextStore(tmp_path / "ctx")
    settings = Settings(artifacts_dir=tmp_path, headless=True)

    async def fake_stream(agent, agent_input, thread_id):
        yield {"type": "message", "content": "hello"}

    # Stub the agent + browser so the test stays offline.
    monkeypatch.setattr(runner, "stream_events", fake_stream)
    monkeypatch.setattr(runner, "build_agent", lambda s, st: object())

    class _Sess:
        page = type("P", (), {"url": "https://x.test"})()
        credentials = None
        email_account = None
        async def start(self): ...
        async def stop(self): ...
    monkeypatch.setattr(runner, "BrowserSession", lambda **k: _Sess())

    events = [e async for e in runner.run_qa(
        "https://x.test", None, None, settings,
        run_store=run_store, context_store=ctx_store, org_id=DEFAULT_ORG_ID)]

    thread_id = next(e["thread_id"] for e in events if e.get("type") == "run_started")
    persisted = await run_store.get_events(DEFAULT_ORG_ID, thread_id)
    assert any(e.get("content") == "hello" for e in persisted)
    rec = await run_store.get_run(DEFAULT_ORG_ID, thread_id)
    assert rec is not None and rec.status in ("finished", "error")
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_runner.py::test_run_qa_persists_run_and_events_to_store -x`
Expected: FAIL — `run_qa()` got an unexpected keyword argument `run_store`.

- [ ] **Step 3: Modify `run_qa`** to accept and use the stores. Change the signature and body:
  - Add params: `run_store: RunStore | None = None, context_store: ContextStore | None = None, org_id: str = DEFAULT_ORG_ID`.
  - At the top, fall back to local if not supplied: `run_store = run_store or LocalRunStore(settings.artifacts_dir)` and `context_store = context_store or LocalContextStore(settings.artifacts_dir / "_context")`.
  - After computing `thread_id`/`url`, call `await run_store.create_run(RunRecord(id=thread_id, org_id=org_id, url=url, brief=brief, status="running"))`.
  - Make `_emit` async (or add an async persist call alongside it): after appending to `events.jsonl`, also `await run_store.append_event(thread_id, ev)`. Keep it best-effort: wrap the store call in `try/except` so a persistence hiccup never aborts a run.
  - Replace `load_master_context(settings)` with `await context_store.load_context(org_id)`.
  - On screenshot save in the agent path, also push bytes via `await run_store.save_artifact(org_id, thread_id, name, data, "image/png")`. (Local impl already writes to the run dir; this is the seam for Supabase.)
  - In the `finally`, after building the report dict, call `await run_store.finish_run(thread_id, status=("error" if errored else "finished"), report=report_dict)`.

  Add imports:

```python
from qa_agent.auth import DEFAULT_ORG_ID
from qa_agent.store.base import ContextStore, RunStore
from qa_agent.store.local import LocalContextStore, LocalRunStore
from qa_agent.store.types import RunRecord
```

> Because `_emit` is called from many places, the cleanest change is to keep `_emit` returning the event (for the generator) and add `await run_store.append_event(...)` at the single `yield _emit(ev)` sites — or convert the per-event flow to an async helper `async def _persist_and_emit(ev)`. Pick the smaller diff for the current structure.

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_runner.py -v`
Expected: all PASS (existing runner tests still green via the local fallback).

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/runner.py tests/test_runner.py
git commit -m "feat(runner): persist runs/events/artifacts via store, per-org context"
```

---

## Phase G — Wire the FastAPI app

### Task 12: Lifespan, store DI, `/health`

**Files:**
- Modify: `src/qa_agent/server/app.py`
- Test: `tests/test_server_runs.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/test_server_runs.py
import pytest
from fastapi.testclient import TestClient

from qa_agent.server.app import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    with TestClient(app) as c:           # triggers lifespan startup
        yield c


def test_health_reports_store_backend(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok" and body["store"] in ("local", "supabase")
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_server_runs.py::test_health_reports_store_backend -x`
Expected: FAIL — 404 (no `/health`).

- [ ] **Step 3: Add a lifespan + `get_store`/`get_context_store` deps + `/health`** to `app.py`:

```python
from contextlib import asynccontextmanager
from fastapi import Depends, Request
from qa_agent.config import get_settings
from qa_agent.store.factory import build_stores
from qa_agent.dispatcher import LocalDispatcher


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    run_store, ctx_store = build_stores(settings)
    app.state.run_store = run_store
    app.state.context_store = ctx_store
    app.state.dispatcher = LocalDispatcher(max_concurrent=settings.max_concurrent_runs)
    app.state.store_kind = "supabase" if settings.use_supabase else "local"
    n = await run_store.sweep_orphans()           # mark deploy-interrupted runs as error
    if n:
        import logging; logging.getLogger(__name__).info("swept %d orphaned runs", n)
    yield


def get_run_store(request: Request):
    return request.app.state.run_store


def get_context_store(request: Request):
    return request.app.state.context_store
```

Then change the app constructor to `app = FastAPI(title="QA Tester Agent", lifespan=lifespan)` and add:

```python
@app.get("/health")
def health(request: Request) -> dict:
    return {"status": "ok", "store": request.app.state.store_kind}
```

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_server_runs.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/server/app.py tests/test_server_runs.py
git commit -m "feat(server): lifespan store DI, orphan sweep, /health"
```

---

### Task 13: Org-scoped `/run`, `/runs`, `/report`, `/artifact`, `/context`, read-through `/events`

**Files:**
- Modify: `src/qa_agent/server/app.py`
- Test: `tests/test_server_runs.py` (append)

- [ ] **Step 1: Write the failing tests** (append)

```python
def test_list_runs_empty_ok(client):
    r = client.get("/runs")
    assert r.status_code == 200 and r.json() == {"runs": []}


def test_context_round_trip(client):
    assert client.get("/context").json() == {"context": ""}
    assert client.put("/context", json={"context": "facts"}).json() == {"ok": True}
    assert client.get("/context").json() == {"context": "facts"}


def test_unknown_report_is_404_not_500(client):
    assert client.get("/report/deadbeef").status_code == 404
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_server_runs.py -k "list_runs_empty or context_round or unknown_report" -x`
Expected: FAIL — `/runs` 404; `/context` still file-backed.

- [ ] **Step 3: Refactor endpoints to use the store + `current_org`.** Key changes in `app.py`:
  - Import: `from qa_agent.auth import current_org`.
  - `/context` GET/PUT: `org = Depends(current_org)`, `cs = Depends(get_context_store)`; `return {"context": await cs.load_context(org)}` and `await cs.save_context(org, body.context)` (keep the 16 KB `413` guard).
  - `POST /run`: build `RunRecord` is done inside `run_qa`; pass `run_store`, `context_store`, `org_id=org` into `run_qa(...)`, and dispatch via `await request.app.state.dispatcher.enqueue(_drive())`. Keep returning `{"run_id": run_id}`.
  - Add `GET /runs`:

```python
@app.get("/runs")
async def list_runs(request: Request, org: str = Depends(current_org)) -> dict:
    runs = await request.app.state.run_store.list_runs(org)
    return {"runs": [
        {"id": r.id, "url": r.url, "status": r.status, "summary": r.summary,
         "passed": r.passed, "total": r.total, "defect_count": r.defect_count,
         "created_at": r.created_at.isoformat() if r.created_at else None}
        for r in runs]}
```

  - `GET /report/{run_id}`: fetch via `rec = await store.get_run(org, run_id)`; `404` if `None`; render from `rec.report`.
  - `GET /artifact`: switch to `?run_id=&name=`; `data = await store.artifact_bytes(org, run_id, name)`; `404` if `None`; return `Response(data, media_type=...)`. (This removes the path-based access entirely — ownership is enforced by `get_run`.)
  - `GET /events/{run_id}` (read-through): on connect, first replay `await store.get_events(org, run_id)`, then tail the live in-memory queue if the run is still active; pop the queue in a `finally`.

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_server_runs.py -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/server/app.py tests/test_server_runs.py
git commit -m "feat(server): org-scoped store endpoints, /runs, read-through /events"
```

---

### Task 14: Global exception handler + HSTS

**Files:**
- Modify: `src/qa_agent/server/app.py`
- Test: `tests/test_server_runs.py` (append)

- [ ] **Step 1: Write the failing test**

```python
def test_hsts_header_present(client):
    assert "strict-transport-security" in {k.lower() for k in client.get("/health").headers}
```

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_server_runs.py::test_hsts_header_present -x`
Expected: FAIL (no header).

- [ ] **Step 3: Add an HSTS middleware + a generic 500 handler**

```python
from fastapi.responses import JSONResponse


@app.middleware("http")
async def security_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return resp


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception) -> JSONResponse:
    import logging; logging.getLogger(__name__).exception("unhandled error")
    return JSONResponse(status_code=500, content={"detail": "internal error"})
```

Also change the `/report` parse failure (app.py:138) to raise `HTTPException(500, "report could not be parsed")` without interpolating `{exc}`.

- [ ] **Step 4: Run to verify it passes**

Run: `../.venv/bin/pytest tests/test_server_runs.py -v`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/qa_agent/server/app.py tests/test_server_runs.py
git commit -m "feat(server): HSTS header + generic 500 handler (no internal leak)"
```

---

## Phase H — Supabase implementations

### Task 15: Migration + seed

**Files:**
- Create: `supabase/migrations/20260624120000_runs.sql`
- Create: `supabase/seed.sql`

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20260624120000_runs.sql
create table if not exists runs (
    id uuid primary key,
    org_id uuid not null default '00000000-0000-0000-0000-000000000001',
    url text not null check (char_length(url) <= 2048),
    brief text,
    status text not null default 'running' check (status in ('running','finished','error')),
    summary text,
    passed int,
    total int,
    defect_count int,
    report jsonb,
    created_at timestamptz not null default now(),
    finished_at timestamptz
);
create index if not exists runs_org_created_idx on runs (org_id, created_at desc);
create index if not exists runs_running_idx on runs (status) where status = 'running';

create table if not exists org_context (
    org_id uuid primary key,
    context text
);

-- RLS on, NO policies: blocks anon/authenticated PostgREST; service-role bypasses.
alter table runs enable row level security;
alter table org_context enable row level security;
```

- [ ] **Step 2: Write the seed**

```sql
-- supabase/seed.sql
insert into org_context (org_id, context)
values ('00000000-0000-0000-0000-000000000001', '')
on conflict (org_id) do nothing;
```

- [ ] **Step 3: Validate locally** (requires Docker + `supabase start`)

Run: `supabase db reset`
Expected: migration + seed apply with no errors; `runs` and `org_context` exist.

> If Docker isn't running, skip the live reset and validate SQL syntax by eye; apply on deploy with `supabase db push`.

- [ ] **Step 4: Create the Storage bucket** (one-time, via Studio or CLI): private bucket `qa-artifacts`, allowed MIME `image/png, application/json, text/html, text/plain`. Document this in the deploy task — it is not a migration.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260624120000_runs.sql supabase/seed.sql
git commit -m "feat(db): runs + org_context schema, RLS-on-no-policy, seed default org"
```

---

### Task 16: `SupabaseRunStore` + `SupabaseContextStore`

**Files:**
- Create: `src/qa_agent/store/supabase_store.py`
- Test: `tests/test_store_supabase.py` (marked, mocked)

- [ ] **Step 1: Write a mocked test** (no live network)

```python
# tests/test_store_supabase.py
import pytest

pytestmark = pytest.mark.supabase


async def test_create_run_calls_insert(monkeypatch):
    from qa_agent.config import Settings
    from qa_agent.store.types import RunRecord
    import qa_agent.store.supabase_store as mod

    calls = {}

    class _Table:
        def insert(self, payload): calls["insert"] = payload; return self
        def execute(self): return type("R", (), {"data": []})()
    class _Client:
        def table(self, name): calls["table"] = name; return _Table()

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    store = mod.SupabaseRunStore(settings)
    await store.create_run(RunRecord(id="abc", org_id="org", url="https://x.test"))
    assert calls["table"] == "runs" and calls["insert"]["id"] == "abc"
```

Register the marker in `pytest.ini` (`markers = browser: ...\n supabase: needs/mocks supabase`).

- [ ] **Step 2: Run to verify it fails**

Run: `../.venv/bin/pytest tests/test_store_supabase.py -x`
Expected: FAIL — `ModuleNotFoundError: qa_agent.store.supabase_store`

- [ ] **Step 3: Implement the Supabase store** (every client call wrapped in `anyio.to_thread.run_sync`)

```python
# src/qa_agent/store/supabase_store.py
from datetime import datetime, timezone

import anyio
from supabase import create_client

from qa_agent.config import Settings
from qa_agent.store.types import RunRecord


def _row_to_record(d: dict) -> RunRecord:
    def _ts(v): return datetime.fromisoformat(v) if v else None
    return RunRecord(
        id=d["id"], org_id=d["org_id"], url=d["url"], brief=d.get("brief"),
        status=d["status"], summary=d.get("summary"), passed=d.get("passed"),
        total=d.get("total"), defect_count=d.get("defect_count"), report=d.get("report"),
        created_at=_ts(d.get("created_at")), finished_at=_ts(d.get("finished_at")),
    )


class SupabaseRunStore:
    def __init__(self, settings: Settings):
        self._c = create_client(settings.supabase_url, settings.supabase_service_role_key)
        self._bucket = settings.supabase_bucket

    async def _run(self, fn):
        return await anyio.to_thread.run_sync(fn)

    async def create_run(self, rec: RunRecord) -> None:
        payload = {"id": rec.id, "org_id": rec.org_id, "url": rec.url,
                   "brief": rec.brief, "status": rec.status}
        await self._run(lambda: self._c.table("runs").insert(payload).execute())

    async def finish_run(self, run_id: str, *, status: str, report: dict | None) -> None:
        upd = {"status": status, "finished_at": datetime.now(timezone.utc).isoformat()}
        if report is not None:
            upd |= {"report": report, "summary": report.get("summary"),
                    "passed": report.get("passed"), "total": report.get("total"),
                    "defect_count": len(report.get("defects", []) or [])}
        await self._run(lambda: self._c.table("runs").update(upd).eq("id", run_id).execute())

    async def get_run(self, org_id: str, run_id: str) -> RunRecord | None:
        r = await self._run(lambda: self._c.table("runs").select("*")
                             .eq("id", run_id).eq("org_id", org_id).limit(1).execute())
        return _row_to_record(r.data[0]) if r.data else None

    async def list_runs(self, org_id: str, limit: int = 50) -> list[RunRecord]:
        r = await self._run(lambda: self._c.table("runs").select("*").eq("org_id", org_id)
                             .order("created_at", desc=True).limit(limit).execute())
        return [_row_to_record(d) for d in r.data]

    async def sweep_orphans(self) -> int:
        r = await self._run(lambda: self._c.table("runs")
                            .update({"status": "error"}).eq("status", "running").execute())
        return len(r.data or [])

    async def append_event(self, run_id: str, event: dict) -> None:
        # Events accumulate in a Storage object events.jsonl (append via read-modify-write
        # is costly; for v1 buffer in-process and flush on finish, OR upsert a per-run blob).
        # Simplest correct v1: store each event under events/<seq>.json is overkill; instead
        # the runner keeps the live events.jsonl locally and we upload it on finish.
        return  # see Task 17 note: event durability handled by finish-time upload

    async def get_events(self, org_id: str, run_id: str) -> list[dict]:
        import json
        if await self.get_run(org_id, run_id) is None:
            return []
        key = f"{org_id}/{run_id}/events.jsonl"
        try:
            raw = await self._run(lambda: self._c.storage.from_(self._bucket).download(key))
        except Exception:
            return []
        return [json.loads(l) for l in raw.decode("utf-8").splitlines() if l]

    async def save_artifact(self, org_id: str, run_id: str, name: str,
                            data: bytes, content_type: str) -> None:
        key = f"{org_id}/{run_id}/{name}"
        await self._run(lambda: self._c.storage.from_(self._bucket).upload(
            key, data, {"content-type": content_type, "upsert": "true"}))

    async def artifact_bytes(self, org_id: str, run_id: str, name: str) -> bytes | None:
        if await self.get_run(org_id, run_id) is None:
            return None
        key = f"{org_id}/{run_id}/{name}"
        try:
            return await self._run(lambda: self._c.storage.from_(self._bucket).download(key))
        except Exception:
            return None


class SupabaseContextStore:
    def __init__(self, settings: Settings):
        self._c = create_client(settings.supabase_url, settings.supabase_service_role_key)

    async def _run(self, fn):
        return await anyio.to_thread.run_sync(fn)

    async def load_context(self, org_id: str) -> str:
        r = await self._run(lambda: self._c.table("org_context").select("context")
                            .eq("org_id", org_id).limit(1).execute())
        return (r.data[0]["context"] or "") if r.data else ""

    async def save_context(self, org_id: str, text: str) -> None:
        await self._run(lambda: self._c.table("org_context")
                        .upsert({"org_id": org_id, "context": text}).execute())
```

> **Event durability note (resolve during implementation):** `append_event` per-event upload to Storage is too chatty. For v1, the runner already writes `events.jsonl` locally during the run; upload that whole file via `save_artifact(org, run_id, "events.jsonl", ...)` in the runner's `finally`. `get_events` reads that object. Live streaming still flows through the in-memory queue, so this only affects post-hoc replay — acceptable for single-instance. If you want live cross-replica replay later, switch to an events table.

- [ ] **Step 4: Run the mocked test**

Run: `../.venv/bin/pytest tests/test_store_supabase.py -v`
Expected: PASS.

- [ ] **Step 5: Adjust the runner** to upload `events.jsonl` via `save_artifact` in its `finally` (per the note), so `get_events` works under Supabase. Add a test mirroring the local one but with the mocked client if practical, else verify by hand on deploy.

- [ ] **Step 6: Commit**

```bash
git add src/qa_agent/store/supabase_store.py tests/test_store_supabase.py pytest.ini src/qa_agent/runner.py
git commit -m "feat(store): SupabaseRunStore/ContextStore (anyio-wrapped, Storage blobs)"
```

---

## Phase I — Deploy

### Task 17: Dockerfile

**Files:**
- Modify: `Dockerfile`

- [ ] **Step 1: Rewrite the Dockerfile**

```dockerfile
FROM mcr.microsoft.com/playwright/python:v1.60.0-jammy

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && playwright install chromium

COPY src ./src
COPY supabase ./supabase

ENV PYTHONPATH=/app/src \
    QA_HEADLESS=true

CMD ["python", "-m", "qa_agent"]
```

> System libs are pre-baked in the base image, so `playwright install chromium` (no `--with-deps`) is enough and fast. `COPY src` (not `COPY . .`) keeps the pip layer cached across doc/test edits.

- [ ] **Step 2: Build locally to verify** (requires Docker)

Run: `docker build -t qa-agent .`
Expected: build succeeds; image present in `docker images`.

> If Docker isn't available locally, defer this verification to the Railway build and watch `railway logs`.

- [ ] **Step 3: Commit**

```bash
git add Dockerfile
git commit -m "build(docker): Playwright base image, pinned chromium, cached layers"
```

---

### Task 18: `railway.json` + graceful shutdown

**Files:**
- Create: `railway.json`
- Modify: `src/qa_agent/__main__.py`

- [ ] **Step 1: Create `railway.json`**

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": { "builder": "DOCKERFILE", "dockerfilePath": "Dockerfile" },
  "deploy": {
    "healthcheckPath": "/health",
    "healthcheckTimeout": 30,
    "restartPolicyType": "ON_FAILURE"
  }
}
```

- [ ] **Step 2: Add graceful shutdown to `__main__.py`** — pass `timeout_graceful_shutdown` to uvicorn:

```python
uvicorn.run(
    "qa_agent.server.app:app",
    host="0.0.0.0",
    port=int(os.environ.get("PORT", "8000")),
    reload=False,
    timeout_graceful_shutdown=30,
)
```

> Confirm the existing `__main__.py` reads `PORT` (it does per CLAUDE.md). Keep `workers=1` (default) — never set >1; the in-memory queue is per-process.

- [ ] **Step 3: Verify the app still boots locally**

Run: `PYTHONPATH=src ../.venv/bin/python -c "import qa_agent.__main__"`
Expected: imports without error.

- [ ] **Step 4: Commit**

```bash
git add railway.json src/qa_agent/__main__.py
git commit -m "build(railway): healthcheck config + graceful shutdown"
```

---

### Task 19: Full suite + docs + deploy

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Run the whole non-browser suite**

Run: `../.venv/bin/pytest -m "not browser"`
Expected: all PASS.

- [ ] **Step 2: Run browser tests** (real Chromium)

Run: `../.venv/bin/pytest -m browser`
Expected: all PASS.

- [ ] **Step 3: Update `CLAUDE.md`** — document: store abstraction + factory, the two new env groups (Supabase), `workers=1` constraint, `/health` + `/runs` endpoints, the `qa-artifacts` bucket + MIME restriction, "no deploy gate (open URL) — accepted risk; gate is the next security task", and the deferred list (job queue, worker split, JWT).

- [ ] **Step 4: Push the migration to Supabase**

Run: `supabase db push`
Expected: `runs` + `org_context` created on `Licom-ai`. Create the `qa-artifacts` Storage bucket (Task 15 Step 4) if not already.

- [ ] **Step 5: Set Railway env vars**

```bash
railway variables --set OPENROUTER=<key> \
  --set SUPABASE_URL=https://myuhbyjquxutcifhmgja.supabase.co \
  --set SUPABASE_SERVICE_ROLE_KEY=<key> \
  --set SUPABASE_ANON_KEY=<key>
```

- [ ] **Step 6: Deploy and watch**

Run: `railway up` then `railway logs`
Expected: `Application startup complete`; `GET /health` returns `{"status":"ok","store":"supabase"}`.

- [ ] **Step 7: Smoke test the live URL** — open it, start a run against a public URL, confirm the report renders and appears in `GET /runs` after a redeploy (persistence proof).

- [ ] **Step 8: Commit docs**

```bash
git add CLAUDE.md
git commit -m "docs: deploy architecture, env, endpoints, deferred work"
```

---

## Self-review notes

- **Spec coverage:** RunStore/ContextStore split ✓ (T3–5,16), async boundary via anyio ✓ (T16), event-persistence ownership in runner ✓ (T11), read-through `/events` ✓ (T13), dispatcher seam ✓ (T9), semaphore cap ✓ (T9 + lifespan T12), orphan sweep ✓ (T12), uuid id + check constraints + indexes + RLS-no-policy ✓ (T15), seed default org ✓ (T15), org-scoped endpoints + storage layout ✓ (T13/T16), redaction + SSRF + exc handler + HSTS ✓ (T7,8,14), pinned deps + Playwright base + workers=1 + /health + railway.json + graceful shutdown + COPY src ✓ (T1,17,18), `get_settings` cache ✓ (T2). Deferred items intentionally absent.
- **Known follow-ups flagged inline:** the `_QUEUES` disconnect-leak fix is folded into the read-through `/events` rewrite (T13 Step 3, "pop the queue in a `finally`"); the Supabase event-durability approach (finish-time `events.jsonl` upload) is called out in T16 for the implementer to wire in T16 Step 5.
- **Type consistency:** `RunStore`/`ContextStore` method names and `RunRecord` fields are identical across T3, T4, T5, T11, T13, T16.
