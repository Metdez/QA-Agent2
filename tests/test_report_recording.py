from qa_agent.recording import RECORDING_NAME
from qa_agent.report.html import render_html
from qa_agent.report.schema import QAReport


def _report() -> QAReport:
    return QAReport(url="https://app.example.com", environment="prod", summary="ok", passed=1, total=1)


def test_player_embedded_when_recording_exists(tmp_path):
    (tmp_path / RECORDING_NAME).write_text("[]", encoding="utf-8")
    html = render_html(_report(), run_dir=tmp_path, embed=True, recording_name=RECORDING_NAME)
    assert "rrwebPlayer" in html
    assert "/static/vendor/rrweb-player.js" in html
    # events loaded from the org-gated /artifact route, scoped to this run id (run_dir name)
    assert f"/artifact?run_id={tmp_path.name}&name={RECORDING_NAME}" in html


def test_no_player_when_recording_missing(tmp_path):
    # recording_name given but the file was never produced -> never emit a dead player
    html = render_html(_report(), run_dir=tmp_path, embed=True, recording_name=RECORDING_NAME)
    assert "rrwebPlayer" not in html


def test_no_player_when_not_requested(tmp_path):
    html = render_html(_report(), run_dir=tmp_path, embed=True)
    assert "rrwebPlayer" not in html
