import json
import os
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from qa_agent.context_store import MAX_CONTEXT_BYTES as _MAX_CONTEXT_BYTES
from qa_agent.store.types import DomainSummary, FeatureRecord, RunRecord
from qa_agent.urls import normalize_host

_META = "run.json"
_EVENTS = "events.jsonl"
_FEATURES = "_features.json"

_STATUS_MAP = {"Pass": "passing", "Fail": "failing", "Blocked": "blocked"}

_SAFE_SEGMENT = re.compile(r"[A-Za-z0-9._-]+")


def _validate_segment(seg: str, what: str) -> str:
    if not seg or seg in (".", "..") or "/" in seg or "\\" in seg or not _SAFE_SEGMENT.fullmatch(seg):
        raise ValueError(f"invalid {what}: {seg!r}")
    return seg


def _now() -> datetime:
    return datetime.now(timezone.utc)


class LocalRunStore:
    """Filesystem-backed run store. One directory per run under `root/<run_id>/`."""

    def __init__(self, root: Path):
        self.root = Path(root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _dir(self, run_id: str) -> Path:
        _validate_segment(run_id, "run_id")
        d = (self.root / run_id).resolve()
        if not d.is_relative_to(self.root):
            raise ValueError(f"invalid run_id: {run_id!r}")
        return d

    def _write_meta(self, rec: RunRecord) -> None:
        d = self._dir(rec.id)
        d.mkdir(parents=True, exist_ok=True)
        payload = {
            "id": rec.id, "org_id": rec.org_id, "url": rec.url, "brief": rec.brief,
            "status": rec.status, "summary": rec.summary, "passed": rec.passed,
            "total": rec.total, "defect_count": rec.defect_count, "report": rec.report,
            "created_at": rec.created_at.isoformat() if rec.created_at else None,
            "finished_at": rec.finished_at.isoformat() if rec.finished_at else None,
            "steel_session_id": rec.steel_session_id,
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
            steel_session_id=d.get("steel_session_id"),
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

    async def set_steel_session_id(self, run_id: str, steel_session_id: str) -> None:
        rec = self._read_meta(run_id)
        if rec is None:
            return
        rec.steel_session_id = steel_session_id
        self._write_meta(rec)

    async def get_run(self, org_id: str, run_id: str) -> RunRecord | None:
        rec = self._read_meta(run_id)
        return rec if rec and rec.org_id == org_id else None

    async def list_runs(self, org_id: str, limit: int = 50) -> list[RunRecord]:
        recs = [self._read_meta(p.name) for p in self.root.iterdir() if p.is_dir()]
        recs = [r for r in recs if r and r.org_id == org_id]
        recs.sort(key=lambda r: r.created_at or _now(), reverse=True)
        return recs[:limit]

    async def sweep_orphans(self, *, steel_api_key: str = "", steel_api_base: str = "") -> int:
        orphaned_sids: list[str] = []
        n = 0
        for p in self.root.iterdir():
            if not p.is_dir():
                continue
            rec = self._read_meta(p.name)
            if rec and rec.status == "running":
                if steel_api_key and rec.steel_session_id:
                    orphaned_sids.append(rec.steel_session_id)
                await self.finish_run(rec.id, status="error", report=None)
                n += 1
        if steel_api_key:
            from qa_agent.browser import steel  # ponytail: lazy to avoid import cycle
            for sid in orphaned_sids:
                await steel.release_session(sid, api_key=steel_api_key, base=steel_api_base)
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
        _validate_segment(name, "artifact name")
        d = self._dir(run_id)
        artifact_path = (d / name).resolve()
        if not artifact_path.is_relative_to(d.resolve()):
            raise ValueError(f"invalid artifact name: {name!r}")
        d.mkdir(parents=True, exist_ok=True)
        artifact_path.write_bytes(data)

    async def artifact_bytes(self, org_id: str, run_id: str, name: str) -> bytes | None:
        _validate_segment(name, "artifact name")
        if await self.get_run(org_id, run_id) is None:
            return None
        d = self._dir(run_id)
        artifact_path = (d / name).resolve()
        if not artifact_path.is_relative_to(d.resolve()):
            raise ValueError(f"invalid artifact name: {name!r}")
        return artifact_path.read_bytes() if artifact_path.exists() else None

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

    async def upsert_features(self, org_id: str, host: str, run_id: str,
                              test_cases: list[dict]) -> None:
        if not host:
            return
        data = self._read_features()
        org = data.setdefault(org_id, {})
        now = _now().isoformat()
        for tc in test_cases or []:
            status = _STATUS_MAP.get(tc.get("status"))  # type: ignore[arg-type]
            name = tc.get("flow")
            if not status or not name:
                continue
            key = f"{host} {name}"
            row = org.get(key)
            if row:
                row.update(status=status, last_run_at=now, last_run_id=run_id,
                           run_count=row.get("run_count", 0) + 1)
            else:
                org[key] = {"org_id": org_id, "host": host, "name": name, "status": status,
                            "description": None, "first_tested_at": now, "last_run_at": now,
                            "last_run_id": run_id, "run_count": 1}
        self._write_features(data)

    async def list_features(self, org_id: str, host: str) -> list[FeatureRecord]:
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

    async def list_domains(self, org_id: str) -> list[DomainSummary]:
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
            out.append(DomainSummary(host=h,
                                     first_seen=min(times) if times else None,
                                     last_run=max(times) if times else None,
                                     run_count=len(rs),
                                     feature_count=feat_counts.get(h, 0)))
        out.sort(key=lambda d: d.last_run or _now(), reverse=True)
        return out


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
