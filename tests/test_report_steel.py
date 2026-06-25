from qa_agent.report.html import render_html
from qa_agent.report.schema import QAReport


def _report() -> QAReport:
    return QAReport(url="https://app.example.com", environment="prod", summary="ok", passed=1, total=1)


def test_iframe_present_when_steel_id(tmp_path):
    html = render_html(_report(), run_dir=tmp_path, embed=True, steel_session_id="sess-abc")
    assert "iframe" in html and "sess-abc/player?interactive=false" in html


def test_no_iframe_without_steel_id(tmp_path):
    html = render_html(_report(), run_dir=tmp_path, embed=True)
    assert "/player?interactive=false" not in html
