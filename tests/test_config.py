import os

from qa_agent.config import Settings


def test_defaults_and_env(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "sk-or-test")
    monkeypatch.delenv("QA_MODEL", raising=False)
    monkeypatch.delenv("QA_HEADLESS", raising=False)
    s = Settings()
    assert s.openrouter_key == "sk-or-test"
    assert s.model == "openai/gpt-5.5"
    assert s.openrouter_base_url == "https://openrouter.ai/api/v1"
    assert s.headless is False
    assert s.allow_destructive is False
    assert s.allow_outbound is False


def test_overrides(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setenv("QA_MODEL", "anthropic/claude-sonnet-4.6")
    monkeypatch.setenv("QA_HEADLESS", "true")
    s = Settings()
    assert s.model == "anthropic/claude-sonnet-4.6"
    assert s.headless is True
