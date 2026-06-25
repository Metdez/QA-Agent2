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


def test_context_file_default_anchored_to_project(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.delenv("QA_CONTEXT_FILE", raising=False)
    s = Settings()
    # Anchored to the project root (qa-agent/data/...), never a bare CWD-relative path.
    assert s.context_file.is_absolute()
    assert s.context_file.parent.name == "data"
    assert s.context_file.name == "master_context.md"


def test_context_file_env_override(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setenv("QA_CONTEXT_FILE", "/tmp/custom_ctx.md")
    s = Settings()
    assert str(s.context_file) == "/tmp/custom_ctx.md"


def test_steering_defaults(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    from qa_agent.config import Settings
    s = Settings()
    assert s.enable_steering is True
    assert s.steer_pause_ttl == 120.0


def test_steering_env_override(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    monkeypatch.setenv("QA_ENABLE_STEERING", "false")
    monkeypatch.setenv("QA_STEER_PAUSE_TTL", "30")
    from qa_agent.config import Settings
    s = Settings()
    assert s.enable_steering is False
    assert s.steer_pause_ttl == 30.0


def test_demo_limits_default(monkeypatch):
    from qa_agent.config import Settings
    s = Settings()
    assert s.demo_run_limit == 3
    assert s.demo_run_window_s == 3600.0


def test_demo_limits_read_env(monkeypatch):
    from qa_agent.config import Settings
    monkeypatch.setenv("QA_DEMO_RUN_LIMIT", "7")
    monkeypatch.setenv("QA_DEMO_RUN_WINDOW_S", "60")
    s = Settings()
    assert s.demo_run_limit == 7
    assert s.demo_run_window_s == 60.0
