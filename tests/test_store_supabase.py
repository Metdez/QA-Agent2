"""Mocked tests for SupabaseRunStore and SupabaseContextStore.

All tests monkeypatch `create_client` so NO real network calls are made.
"""
import pytest

pytestmark = pytest.mark.supabase


# ---------------------------------------------------------------------------
# Test: create_run calls .table("runs").insert(...)
# ---------------------------------------------------------------------------

async def test_create_run_calls_insert(monkeypatch):
    from qa_agent.config import Settings
    from qa_agent.store.types import RunRecord
    import qa_agent.store.supabase_store as mod

    calls = {}

    class _Table:
        def insert(self, payload):
            calls["insert"] = payload
            return self

        def execute(self):
            return type("R", (), {"data": []})()

    class _Client:
        def table(self, name):
            calls["table"] = name
            return _Table()

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    store = mod.SupabaseRunStore(settings)
    await store.create_run(RunRecord(id="abc", org_id="org", url="https://x.test"))
    assert calls["table"] == "runs" and calls["insert"]["id"] == "abc"


async def test_get_run_invalid_uuid_returns_none_without_query(monkeypatch):
    """A non-UUID run_id must short-circuit to None (404), never hit the uuid column (500)."""
    from qa_agent.config import Settings
    import qa_agent.store.supabase_store as mod

    class _Client:
        def table(self, name):
            raise AssertionError("get_run must not query for a non-UUID id")

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co", supabase_service_role_key="svc")
    store = mod.SupabaseRunStore(settings)
    assert await store.get_run("00000000-0000-0000-0000-000000000001", "deadbeef") is None


# ---------------------------------------------------------------------------
# Test: finish_run calls .table("runs").update(...).eq("id", ...)
# ---------------------------------------------------------------------------

async def test_finish_run_calls_update(monkeypatch):
    from qa_agent.config import Settings
    import qa_agent.store.supabase_store as mod

    calls = {}

    class _Table:
        def update(self, payload):
            calls["update"] = payload
            return self

        def eq(self, col, val):
            calls[f"eq_{col}"] = val
            return self

        def execute(self):
            return type("R", (), {"data": []})()

    class _Client:
        def table(self, name):
            return _Table()

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    store = mod.SupabaseRunStore(settings)
    await store.finish_run("abc", status="finished",
                           report={"summary": "ok", "passed": 2, "total": 3, "defects": ["d1"]})
    assert calls["update"]["status"] == "finished"
    assert calls["update"]["summary"] == "ok"
    assert calls["update"]["passed"] == 2
    assert calls["update"]["total"] == 3
    assert calls["update"]["defect_count"] == 1
    assert calls["eq_id"] == "abc"


# ---------------------------------------------------------------------------
# Test: get_run returns RunRecord from row data
# ---------------------------------------------------------------------------

async def test_get_run_returns_record(monkeypatch):
    from qa_agent.config import Settings
    from qa_agent.store.types import RunRecord
    import qa_agent.store.supabase_store as mod

    row = {
        "id": "abc", "org_id": "org", "url": "https://x.test",
        "brief": None, "status": "running", "summary": None,
        "passed": None, "total": None, "defect_count": None,
        "report": None, "created_at": None, "finished_at": None,
    }

    class _Query:
        def select(self, *a): return self
        def eq(self, col, val): return self
        def limit(self, n): return self
        def execute(self): return type("R", (), {"data": [row]})()

    class _Client:
        def table(self, name): return _Query()

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    store = mod.SupabaseRunStore(settings)
    rec = await store.get_run("org", "11111111-1111-1111-1111-111111111111")  # real ids are uuids
    assert isinstance(rec, RunRecord)
    assert rec.id == "abc" and rec.url == "https://x.test"


# ---------------------------------------------------------------------------
# Test: get_run returns None when no data
# ---------------------------------------------------------------------------

async def test_get_run_missing_returns_none(monkeypatch):
    from qa_agent.config import Settings
    import qa_agent.store.supabase_store as mod

    class _Query:
        def select(self, *a): return self
        def eq(self, col, val): return self
        def limit(self, n): return self
        def execute(self): return type("R", (), {"data": []})()

    class _Client:
        def table(self, name): return _Query()

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    store = mod.SupabaseRunStore(settings)
    rec = await store.get_run("org", "missing")
    assert rec is None


# ---------------------------------------------------------------------------
# Test: list_runs calls .order("created_at", desc=True).limit(...)
# ---------------------------------------------------------------------------

async def test_list_runs_returns_records(monkeypatch):
    from qa_agent.config import Settings
    from qa_agent.store.types import RunRecord
    import qa_agent.store.supabase_store as mod

    row = {
        "id": "abc", "org_id": "org", "url": "https://x.test",
        "brief": None, "status": "running", "summary": None,
        "passed": None, "total": None, "defect_count": None,
        "report": None, "created_at": None, "finished_at": None,
    }

    class _Query:
        def select(self, *a): return self
        def eq(self, col, val): return self
        def order(self, col, **kw): return self
        def limit(self, n): return self
        def execute(self): return type("R", (), {"data": [row]})()

    class _Client:
        def table(self, name): return _Query()

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    store = mod.SupabaseRunStore(settings)
    runs = await store.list_runs("org")
    assert len(runs) == 1 and isinstance(runs[0], RunRecord)


# ---------------------------------------------------------------------------
# Test: append_event is a no-op (does not raise)
# ---------------------------------------------------------------------------

async def test_append_event_is_noop(monkeypatch):
    from qa_agent.config import Settings
    import qa_agent.store.supabase_store as mod

    monkeypatch.setattr(mod, "create_client", lambda url, key: object())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    store = mod.SupabaseRunStore(settings)
    # Should not raise even though the client is a bare object
    result = await store.append_event("abc", {"type": "message"})
    assert result is None


# ---------------------------------------------------------------------------
# Test: ContextStore.load_context and save_context
# ---------------------------------------------------------------------------

async def test_context_store_load_save(monkeypatch):
    from qa_agent.config import Settings
    import qa_agent.store.supabase_store as mod

    calls = {}

    class _Table:
        def __init__(self):
            self._op = None
            self._payload = None

        def select(self, *a): return self
        def eq(self, col, val): return self
        def limit(self, n): return self

        def upsert(self, payload):
            calls["upsert"] = payload
            return self

        def execute(self):
            if "upsert" in calls:
                return type("R", (), {"data": []})()
            return type("R", (), {"data": [{"context": "hello"}]})()

    class _Client:
        def table(self, name): return _Table()

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    ctx_store = mod.SupabaseContextStore(settings)
    text = await ctx_store.load_context("org")
    assert text == "hello"

    await ctx_store.save_context("org", "new text")
    assert calls["upsert"]["context"] == "new text"
    assert calls["upsert"]["org_id"] == "org"


# ---------------------------------------------------------------------------
# Test: factory lazy import builds SupabaseRunStore when use_supabase=True
# ---------------------------------------------------------------------------

async def test_factory_builds_supabase_store(monkeypatch):
    """Verify build_stores selects SupabaseRunStore when use_supabase is True."""
    import qa_agent.store.supabase_store as mod
    from qa_agent.store.factory import build_stores
    from qa_agent.config import Settings
    from qa_agent.store.base import RunStore

    class _Client:
        def table(self, name): return self
        def select(self, *a): return self
        def eq(self, *a): return self
        def limit(self, *a): return self
        def execute(self): return type("R", (), {"data": []})()

    monkeypatch.setattr(mod, "create_client", lambda url, key: _Client())
    settings = Settings(supabase_url="https://x.supabase.co",
                        supabase_service_role_key="svc")
    run_store, ctx_store = build_stores(settings)
    assert isinstance(run_store, mod.SupabaseRunStore)
    assert isinstance(run_store, RunStore)
