"""Supabase-backed implementations of RunStore and ContextStore.

Every supabase-py call is synchronous (blocking HTTP); each is wrapped in
``anyio.to_thread.run_sync`` via the ``_run`` helper so the event loop is
never blocked.

Event durability note: ``append_event`` is intentionally a no-op.  The
runner buffers events locally in ``events.jsonl`` during the run and uploads
the whole file via ``save_artifact(org_id, run_id, "events.jsonl", ...)`` in
its ``finally`` block.  ``get_events`` reads that Storage object.  This keeps
event writes off the hot path and avoids the read-modify-write chattiness of
per-event uploads.  For cross-replica live streaming a dedicated events table
would be appropriate (deferred).
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from uuid import UUID

import anyio
from supabase import create_client  # noqa: E402 — top-level for monkeypatch

from qa_agent.config import Settings
from qa_agent.obs import get_logger
from qa_agent.store.types import RunRecord, FeatureRecord, DomainSummary

log = get_logger(__name__)

_STATUS_MAP = {"Pass": "passing", "Fail": "failing", "Blocked": "blocked"}


def _feature_row_to_record(d: dict) -> FeatureRecord:
    def _ts(v: str | None) -> datetime | None:
        return datetime.fromisoformat(v) if v else None

    return FeatureRecord(
        org_id=d["org_id"],
        host=d["host"],
        name=d["name"],
        status=d["status"],
        description=d.get("description"),
        first_tested_at=_ts(d.get("first_tested_at")),
        last_run_at=_ts(d.get("last_run_at")),
        last_run_id=d.get("last_run_id"),
        run_count=d.get("run_count", 0),
    )


def _row_to_record(d: dict) -> RunRecord:
    def _ts(v: str | None) -> datetime | None:
        return datetime.fromisoformat(v) if v else None

    return RunRecord(
        id=d["id"],
        org_id=d["org_id"],
        url=d["url"],
        brief=d.get("brief"),
        status=d["status"],
        summary=d.get("summary"),
        passed=d.get("passed"),
        total=d.get("total"),
        defect_count=d.get("defect_count"),
        report=d.get("report"),
        created_at=_ts(d.get("created_at")),
        finished_at=_ts(d.get("finished_at")),
        steel_session_id=d.get("steel_session_id"),
    )


class SupabaseRunStore:
    def __init__(self, settings: Settings) -> None:
        self._c = create_client(settings.supabase_url, settings.supabase_service_role_key)
        self._bucket = settings.supabase_bucket

    async def _run(self, fn):
        return await anyio.to_thread.run_sync(fn)

    # ------------------------------------------------------------------
    # RunStore protocol
    # ------------------------------------------------------------------

    async def create_run(self, rec: RunRecord) -> None:
        payload = {
            "id": rec.id,
            "org_id": rec.org_id,
            "url": rec.url,
            "brief": rec.brief,
            "status": rec.status,
            "steel_session_id": rec.steel_session_id,
        }
        await self._run(lambda: self._c.table("runs").insert(payload).execute())

    async def finish_run(self, run_id: str, *, status: str, report: dict | None) -> None:
        upd: dict = {
            "status": status,
            "finished_at": datetime.now(timezone.utc).isoformat(),
        }
        if report is not None:
            upd |= {
                "report": report,
                "summary": report.get("summary"),
                "passed": report.get("passed"),
                "total": report.get("total"),
                "defect_count": len(report.get("defects", []) or []),
            }
        await self._run(lambda: self._c.table("runs").update(upd).eq("id", run_id).execute())

    async def get_run(self, org_id: str, run_id: str) -> RunRecord | None:
        # `runs.id` is a uuid column; a non-UUID id (e.g. a guessed/garbage path) would make
        # Postgres raise. Treat it as "not found" so callers return 404, not 500.
        try:
            UUID(str(run_id))
        except (ValueError, TypeError):
            return None
        r = await self._run(
            lambda: self._c.table("runs")
            .select("*")
            .eq("id", run_id)
            .eq("org_id", org_id)
            .limit(1)
            .execute()
        )
        return _row_to_record(r.data[0]) if r.data else None

    async def list_runs(self, org_id: str, limit: int = 50) -> list[RunRecord]:
        r = await self._run(
            lambda: self._c.table("runs")
            .select("*")
            .eq("org_id", org_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return [_row_to_record(d) for d in r.data]

    async def sweep_orphans(self, *, steel_api_key: str = "", steel_api_base: str = "") -> int:
        r = await self._run(
            lambda: self._c.table("runs")
            .select("steel_session_id")
            .eq("status", "running")
            .execute()
        )
        orphaned_sids = [
            row["steel_session_id"]
            for row in (r.data or [])
            if row.get("steel_session_id") and steel_api_key
        ]
        upd = await self._run(
            lambda: self._c.table("runs")
            .update({"status": "error"})
            .eq("status", "running")
            .execute()
        )
        if steel_api_key:
            from qa_agent.browser import steel  # ponytail: lazy to avoid import cycle
            for sid in orphaned_sids:
                await steel.release_session(sid, api_key=steel_api_key, base=steel_api_base)
        return len(upd.data or [])

    async def set_steel_session_id(self, run_id: str, steel_session_id: str) -> None:
        await self._run(
            lambda: self._c.table("runs")
            .update({"steel_session_id": steel_session_id})
            .eq("id", run_id)
            .execute()
        )

    async def append_event(self, run_id: str, event: dict) -> None:  # noqa: ARG002
        # Deliberate no-op — see module docstring.
        return

    async def get_events(self, org_id: str, run_id: str) -> list[dict]:
        if await self.get_run(org_id, run_id) is None:
            return []
        key = f"{org_id}/{run_id}/events.jsonl"
        try:
            raw: bytes = await self._run(
                lambda: self._c.storage.from_(self._bucket).download(key)
            )
        except Exception as exc:  # absent object is normal; log for misconfig diagnosis
            log.debug("get_events: could not download %s: %s", key, exc)
            return []
        return [json.loads(line) for line in raw.decode("utf-8").splitlines() if line]

    async def save_artifact(
        self, org_id: str, run_id: str, name: str, data: bytes, content_type: str
    ) -> None:
        key = f"{org_id}/{run_id}/{name}"
        await self._run(
            lambda: self._c.storage.from_(self._bucket).upload(
                key, data, {"content-type": content_type, "upsert": "true"}
            )
        )

    async def artifact_bytes(self, org_id: str, run_id: str, name: str) -> bytes | None:
        if await self.get_run(org_id, run_id) is None:
            return None
        key = f"{org_id}/{run_id}/{name}"
        try:
            return await self._run(
                lambda: self._c.storage.from_(self._bucket).download(key)
            )
        except Exception as exc:  # absent object is normal; log for misconfig diagnosis
            log.debug("artifact_bytes: could not download %s: %s", key, exc)
            return None

    # ponytail: read-modify-write upsert; concurrent same-feature runs can race run_count by ±1 — fine for a registry counter, RPC increment if it ever matters.
    async def upsert_features(self, org_id: str, host: str, run_id: str,
                              test_cases: list[dict]) -> None:
        if not host:
            return
        now = datetime.now(timezone.utc).isoformat()
        for tc in test_cases or []:
            status = _STATUS_MAP.get(tc.get("status"))
            name = tc.get("flow")
            if not status or not name:
                continue
            existing = await self._run(
                lambda _o=org_id, _h=host, _n=name: self._c.table("features")
                .select("id,run_count")
                .eq("org_id", _o)
                .eq("host", _h)
                .eq("name", _n)
                .limit(1)
                .execute()
            )
            if existing.data:
                row = existing.data[0]
                new_count = (row.get("run_count") or 0) + 1
                await self._run(
                    lambda _id=row["id"], _s=status, _now=now, _rid=run_id, _nc=new_count: (
                        self._c.table("features")
                        .update({"status": _s, "last_run_at": _now, "last_run_id": _rid, "run_count": _nc})
                        .eq("id", _id)
                        .execute()
                    )
                )
            else:
                await self._run(
                    lambda _o=org_id, _h=host, _n=name, _s=status, _now=now, _rid=run_id: (
                        self._c.table("features")
                        .insert({"org_id": _o, "host": _h, "name": _n, "status": _s,
                                 "first_tested_at": _now, "last_run_at": _now,
                                 "last_run_id": _rid, "run_count": 1})
                        .execute()
                    )
                )

    async def list_features(self, org_id: str, host: str) -> list[FeatureRecord]:
        r = await self._run(
            lambda: self._c.table("features")
            .select("*")
            .eq("org_id", org_id)
            .eq("host", host)
            .order("name")
            .execute()
        )
        return [_feature_row_to_record(d) for d in (r.data or [])]

    async def list_domains(self, org_id: str) -> list[DomainSummary]:
        from qa_agent.urls import normalize_host  # ponytail: lazy to keep import graph clean
        runs = await self._run(
            lambda: self._c.table("runs").select("url,created_at").eq("org_id", org_id).execute()
        )
        feats = await self._run(
            lambda: self._c.table("features").select("host").eq("org_id", org_id).execute()
        )
        by_host: dict[str, dict] = {}
        for row in (runs.data or []):
            h = normalize_host(row.get("url") or "")
            if not h:
                continue
            ts = datetime.fromisoformat(row["created_at"]) if row.get("created_at") else None
            e = by_host.setdefault(h, {"first": ts, "last": ts, "n": 0})
            e["n"] += 1
            if ts:
                e["first"] = min(e["first"], ts) if e["first"] else ts
                e["last"] = max(e["last"], ts) if e["last"] else ts
        fc: dict[str, int] = {}
        for row in (feats.data or []):
            fc[row["host"]] = fc.get(row["host"], 0) + 1
        out = [
            DomainSummary(host=h, first_seen=e["first"], last_run=e["last"],
                          run_count=e["n"], feature_count=fc.get(h, 0))
            for h, e in by_host.items()
        ]
        out.sort(key=lambda d: d.last_run or datetime.min.replace(tzinfo=timezone.utc), reverse=True)
        return out


class SupabaseContextStore:
    def __init__(self, settings: Settings) -> None:
        self._c = create_client(settings.supabase_url, settings.supabase_service_role_key)

    async def _run(self, fn):
        return await anyio.to_thread.run_sync(fn)

    # ------------------------------------------------------------------
    # ContextStore protocol
    # ------------------------------------------------------------------

    async def load_context(self, org_id: str) -> str:
        r = await self._run(
            lambda: self._c.table("org_context")
            .select("context")
            .eq("org_id", org_id)
            .limit(1)
            .execute()
        )
        return (r.data[0]["context"] or "") if r.data else ""

    async def save_context(self, org_id: str, text: str) -> None:
        await self._run(
            lambda: self._c.table("org_context")
            .upsert({"org_id": org_id, "context": text})
            .execute()
        )
