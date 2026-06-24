from enum import Enum

from pydantic import BaseModel, Field


class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


SEVERITY_ORDER: dict[Severity, int] = {
    Severity.CRITICAL: 0, Severity.HIGH: 1, Severity.MEDIUM: 2, Severity.LOW: 3,
}


class Status(str, Enum):
    PASS = "Pass"
    FAIL = "Fail"
    BLOCKED = "Blocked"
    SKIPPED = "Skipped"


class BlockedReason(str, Enum):
    """Why a step was Blocked — forces the harness-vs-product attribution to be explicit.
    Only PRODUCT_BEHAVIOR may justify an associated Defect (and only with its own evidence)."""
    HARNESS_LIMITATION = "harness_limitation"   # agent/perception gap: overlay masked the page, ref absent, budget spent
    PRODUCT_BEHAVIOR = "product_behavior"       # the product itself misbehaved (control inert, JS error on click)
    ENVIRONMENT = "environment"                 # upstream/infra: network timeout, auth blocked, browser crash


class Step(BaseModel):
    action: str
    expected: str
    actual: str
    status: Status


class TestCase(BaseModel):
    flow: str
    steps: list[Step] = Field(default_factory=list)
    status: Status
    severity: Severity | None = None
    blocked_reason: BlockedReason | None = None   # required reasoning when status is Blocked
    evidence: list[str] = Field(default_factory=list)


class Defect(BaseModel):
    title: str
    severity: Severity
    description: str
    evidence: list[str] = Field(default_factory=list)


class QAReport(BaseModel):
    url: str
    environment: str
    summary: str
    passed: int
    total: int
    test_cases: list[TestCase] = Field(default_factory=list)
    defects: list[Defect] = Field(default_factory=list)
    coverage_gaps: list[str] = Field(default_factory=list)
