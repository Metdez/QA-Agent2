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
    steel_session_id: str | None = None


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
