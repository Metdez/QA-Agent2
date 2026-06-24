import logging

import pytest

from qa_agent.obs import (
    add_run_log_file,
    configure_logging,
    enable_tracing,
    get_logger,
    mask_code,
    remove_run_log_file,
    _reset_for_tests,
)


@pytest.fixture(autouse=True)
def _clean_logging():
    _reset_for_tests()
    yield
    _reset_for_tests()


def test_configure_logging_writes_central_file(tmp_path):
    configure_logging(level="DEBUG", log_dir=tmp_path)
    get_logger("qa_agent.test").debug("hello-central")
    for h in logging.getLogger("qa_agent").handlers:
        h.flush()
    central = tmp_path / "qa-agent.log"
    assert central.exists()
    assert "hello-central" in central.read_text()


def test_configure_logging_is_idempotent(tmp_path):
    configure_logging(level="INFO", log_dir=tmp_path)
    configure_logging(level="INFO", log_dir=tmp_path)
    root = logging.getLogger("qa_agent")
    centrals = [h for h in root.handlers if getattr(h, "_qa_central", False)]
    assert len(centrals) == 1  # not duplicated on the second call


def test_per_run_log_file_captures_and_detaches(tmp_path):
    configure_logging(level="INFO", log_dir=tmp_path)
    run_dir = tmp_path / "run1"
    handler = add_run_log_file(run_dir)
    get_logger("qa_agent.run").info("in-run-line")
    handler.flush()
    run_log = run_dir / "run.log"
    assert run_log.exists() and "in-run-line" in run_log.read_text()

    remove_run_log_file(handler)
    assert handler not in logging.getLogger("qa_agent").handlers


def test_enable_tracing_off_without_key():
    class _S:
        langsmith_api_key = ""

    assert enable_tracing(_S()) is False


def test_enable_tracing_on_with_key(monkeypatch):
    monkeypatch.delenv("LANGSMITH_TRACING", raising=False)

    class _S:
        langsmith_api_key = "lsv2_test"
        langsmith_project = "unit-test"
        langsmith_endpoint = ""

    assert enable_tracing(_S()) is True
    import os

    assert os.environ["LANGSMITH_TRACING"] == "true"
    assert os.environ["LANGSMITH_PROJECT"] == "unit-test"


def test_mask_code():
    assert mask_code("246810") == "2****0"
    assert mask_code("") == "(none)"
