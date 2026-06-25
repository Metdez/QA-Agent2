import base64
from pathlib import Path

from qa_agent.report.html import render_html
from qa_agent.report.schema import Defect, QAReport, Severity, Status, Step, TestCase


def _report() -> QAReport:
    return QAReport(
        url="https://app.example.com/x/automations",
        environment="pre-prod",
        summary="One flow failed; builder returned 500.",
        passed=1,
        total=2,
        test_cases=[
            TestCase(
                flow="Create automation",
                steps=[Step(action="Click create", expected="form appears", actual="form appeared", status=Status.PASS)],
                status=Status.PASS,
                evidence=["step-001.png", "Initial get_failed_requests: (none)"],
            ),
            TestCase(
                flow="Open builder",
                steps=[Step(action="Open builder", expected="no 5xx", actual="HTTP 500", status=Status.FAIL)],
                status=Status.FAIL,
                severity=Severity.CRITICAL,
                evidence=["step-002.png"],
            ),
        ],
        defects=[
            Defect(title="Minor copy typo", severity=Severity.LOW, description="Header says 'Automaton'.", evidence=[]),
            Defect(title="Builder returns 500", severity=Severity.CRITICAL, description="GET /builder -> 500.", evidence=["step-002.png"]),
        ],
        coverage_gaps=["Deletion not tested (non-destructive policy)."],
    )


def test_renders_core_content(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "<html" in html.lower()
    assert "app.example.com/x/automations" in html
    assert "pre-prod" in html
    assert "1/2 flows passed" in html
    assert "builder returned 500" in html.lower()  # summary
    assert "Create automation" in html
    assert "Open builder" in html
    assert "Builder returns 500" in html
    assert "Deletion not tested (non-destructive policy)." in html


def test_defects_ranked_critical_first(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert html.index("Builder returns 500") < html.index("Minor copy typo")


def test_defects_render_after_test_cases(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert html.index("<h2>Test cases</h2>") < html.index("<h2>Defects</h2>")


def test_overall_status_is_fail_when_a_flow_fails(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    head = html[: html.find("Open builder")]
    assert "Fail" in head


def test_empty_report_renders_fallbacks(tmp_path):
    r = QAReport(url="u", environment="e", summary="s", passed=0, total=0,
                 test_cases=[], defects=[], coverage_gaps=[])
    html = render_html(r, run_dir=tmp_path, embed=False)
    assert "No defects found." in html
    assert "No test cases." in html
    assert "None." in html
    assert "Incomplete" in html  # total==0 -> Incomplete


def test_overall_status_pass_when_all_pass(tmp_path):
    r = QAReport(url="u", environment="e", summary="s", passed=2, total=2,
                 test_cases=[
                     TestCase(flow="A", steps=[], status=Status.PASS),
                     TestCase(flow="B", steps=[], status=Status.PASS),
                 ], defects=[], coverage_gaps=[])
    html = render_html(r, run_dir=tmp_path, embed=False)
    head = html[: html.find("Test cases")]
    assert "Pass" in head


def test_overall_status_blocked_when_blocked_and_no_fail(tmp_path):
    r = QAReport(url="u", environment="e", summary="s", passed=0, total=1,
                 test_cases=[TestCase(flow="A", steps=[], status=Status.BLOCKED)],
                 defects=[], coverage_gaps=[])
    html = render_html(r, run_dir=tmp_path, embed=False)
    head = html[: html.find("Test cases")]
    assert "Blocked" in head


def test_test_case_severity_badge_rendered(tmp_path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "sev-critical" in html


def _write_png(path: Path) -> None:
    # 1x1 transparent PNG
    path.write_bytes(base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
    ))


def test_embed_true_inlines_base64_no_artifact_paths(tmp_path: Path):
    _write_png(tmp_path / "step-001.png")
    _write_png(tmp_path / "step-002.png")
    html = render_html(_report(), run_dir=tmp_path, embed=True)
    assert "data:image/png;base64," in html
    assert "/artifact" not in html
    assert str(tmp_path) not in html  # no absolute filesystem path leaks


def test_embed_false_uses_artifact_route_no_base64(tmp_path: Path):
    _write_png(tmp_path / "step-001.png")
    _write_png(tmp_path / "step-002.png")
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "/artifact?path=" in html
    assert "data:image/png;base64," not in html


def test_text_evidence_rendered_not_as_image(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "Initial get_failed_requests: (none)" in html


def test_missing_screenshot_degrades_to_text(tmp_path: Path):
    # no PNG files written -> the basename should still appear, but not as an <img>
    html = render_html(_report(), run_dir=tmp_path, embed=True)
    assert "step-002.png" in html
    assert "data:image/png;base64," not in html  # nothing to embed


def test_absolute_path_evidence_resolves_by_basename(tmp_path: Path):
    _write_png(tmp_path / "step-001.png")
    r = QAReport(
        url="u", environment="e", summary="s", passed=1, total=1,
        test_cases=[TestCase(flow="F", steps=[], status=Status.PASS,
                             evidence=[str(tmp_path / "step-001.png")])],
        defects=[], coverage_gaps=[],
    )
    html = render_html(r, run_dir=tmp_path, embed=True)
    assert "data:image/png;base64," in html


def test_includes_styles_and_interactivity(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "<style" in html
    assert "<script" in html
    assert 'data-filter' in html
    assert 'id="lightbox"' in html


def test_self_contained_no_external_requests(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "https://cdn" not in html
    assert "<link" not in html  # no external stylesheet


def test_downscale_bounds_large_png(tmp_path: Path):
    # Spec: embed=True must downscale a large source PNG to a bounded thumbnail (long edge <= cap).
    # The other embed tests use a 1x1 PNG, which never exercises the bounding constraint.
    import io

    import pytest

    Image = pytest.importorskip("PIL.Image")

    buf = io.BytesIO()
    Image.new("RGB", (2000, 1500), "red").save(buf, format="PNG")
    big = buf.getvalue()
    (tmp_path / "step-001.png").write_bytes(big)

    from qa_agent.report.html import _downscale_png

    small = _downscale_png(big)
    w, h = Image.open(io.BytesIO(small)).size
    assert max(w, h) <= 900, f"thumbnail not bounded: {w}x{h}"
    assert len(small) < len(big), "downscaled bytes not smaller than source"
