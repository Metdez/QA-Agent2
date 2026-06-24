from qa_agent.report.render import render_markdown
from qa_agent.report.schema import Defect, QAReport, Severity, Status, Step, TestCase


def _report():
    return QAReport(
        url="https://app.example.com/x/automations",
        environment="pre-prod",
        summary="One flow failed.",
        passed=1,
        total=2,
        test_cases=[
            TestCase(flow="Create", steps=[Step(action="a", expected="b", actual="b", status=Status.PASS)], status=Status.PASS, evidence=["step-001.png"]),
            TestCase(flow="Builder", steps=[Step(action="a", expected="no 5xx", actual="500", status=Status.FAIL)], status=Status.FAIL, severity=Severity.CRITICAL, evidence=["step-002.png"]),
        ],
        defects=[
            Defect(title="Low thing", severity=Severity.LOW, description="x", evidence=[]),
            Defect(title="Builder 500", severity=Severity.CRITICAL, description="x", evidence=["step-002.png"]),
        ],
        coverage_gaps=["No deletion tested"],
    )


def test_render_has_header_and_score():
    md = render_markdown(_report())
    assert "# QA Report" in md
    assert "1/2" in md
    assert "pre-prod" in md


def test_defects_ranked_critical_first():
    md = render_markdown(_report())
    assert md.index("Builder 500") < md.index("Low thing")
