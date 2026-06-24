from langchain_openai import ChatOpenAI

from qa_agent.config import Settings
from qa_agent.model import build_model


def test_build_model_targets_openrouter(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "sk-or-test")
    monkeypatch.delenv("QA_MODEL", raising=False)
    model = build_model(Settings())
    assert isinstance(model, ChatOpenAI)
    assert model.model_name == "openai/gpt-5.5"


def test_build_model_caps_max_tokens(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "sk-or-test")
    monkeypatch.delenv("QA_MAX_TOKENS", raising=False)
    model = build_model(Settings())
    # default cap keeps per-call cost bounded (and fits modest OpenRouter budgets)
    assert model.max_tokens == 16000


def test_max_tokens_overridable(monkeypatch):
    monkeypatch.setenv("OPENROUTER", "sk-or-test")
    monkeypatch.setenv("QA_MAX_TOKENS", "8000")
    model = build_model(Settings())
    assert model.max_tokens == 8000
