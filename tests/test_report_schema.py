from qa_agent.report.schema import Defect, QAReport, Severity, Status, Step, TestCase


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
