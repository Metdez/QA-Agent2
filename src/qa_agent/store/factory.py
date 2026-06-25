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
