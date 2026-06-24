from qa_agent.config import Settings
from qa_agent.guardrails import classify_action, is_allowed


def test_classifies_destructive():
    assert classify_action("Delete project") == "destructive"
    assert classify_action("Remove member") == "destructive"


def test_classifies_outbound():
    assert classify_action("Send invite to teammate") == "outbound"
    assert classify_action("Update billing card") == "outbound"


def test_classifies_safe():
    assert classify_action("Create automation") == "safe"
    assert classify_action("Open builder") == "safe"


def test_is_allowed_blocks_by_default(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    s = Settings()
    assert is_allowed("destructive", s) is False
    assert is_allowed("outbound", s) is False
    assert is_allowed("safe", s) is True


def test_is_allowed_respects_opt_in(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    s = Settings(allow_destructive=True, allow_outbound=True)
    assert is_allowed("destructive", s) is True
    assert is_allowed("outbound", s) is True
