from qa_agent.report.schema import BlockedReason, Defect, QAReport, Severity, Status, Step, TestCase


def test_blocked_reason_round_trips():
    """A Blocked step attributed to a harness limitation must serialize and carry no defect."""
    tc = TestCase(
        flow="Project Chat submit",
        steps=[Step(action="look for chat input after opening file picker",
                    expected="composer reachable", actual="overlay masked the page", status=Status.BLOCKED)],
        status=Status.BLOCKED,
        blocked_reason=BlockedReason.HARNESS_LIMITATION,
        evidence=["step-005.png"],
    )
    again = TestCase.model_validate_json(tc.model_dump_json())
    assert again.blocked_reason == BlockedReason.HARNESS_LIMITATION
    assert again.severity is None  # blocked-by-harness is a coverage gap, not a severity-bearing defect


def test_blocked_reason_defaults_none():
    tc = TestCase(flow="x", status=Status.PASS)
    assert tc.blocked_reason is None


def test_report_round_trips():
    report = QAReport(
        url="https://app.example.com/[org]/automations",
        environment="pre-prod",
        summary="Main flow works; one console error.",
        passed=1,
        total=2,
        test_cases=[
            TestCase(
                flow="Create automation",
                steps=[Step(action="click Create", expected="row appears", actual="row appeared", status=Status.PASS)],
                status=Status.PASS,
                severity=None,
                evidence=["step-001.png"],
            ),
            TestCase(
                flow="Open builder",
                steps=[Step(action="open builder", expected="no 5xx", actual="500 returned", status=Status.FAIL)],
                status=Status.FAIL,
                severity=Severity.CRITICAL,
                evidence=["step-002.png"],
            ),
        ],
        defects=[Defect(title="Builder 500", severity=Severity.CRITICAL, description="GET builder -> 500", evidence=["step-002.png"])],
        coverage_gaps=["Did not test deletion (non-destructive policy)"],
    )
    dumped = report.model_dump_json()
    again = QAReport.model_validate_json(dumped)
    assert again.passed == 1
    assert again.test_cases[1].severity == Severity.CRITICAL
