from pathlib import Path

import pytest

from qa_agent.agent import build_agent
from qa_agent.browser.session import BrowserSession
from qa_agent.config import Settings
from qa_agent.prompts import QA_SYSTEM_PROMPT


def test_prompt_encodes_core_policy():
    p = QA_SYSTEM_PROMPT.lower()
    assert "non-destructive" in p
    assert "evidence" in p
    assert "5xx" in p or "500" in p
    assert "snapshot" in p                       # perception loop
    assert "never" in p and "selector" in p      # anti-hallucination clause
    assert "write_todos" in p or "todo" in p     # planner adoption
    assert "reflect" in p or "review" in p        # reflection pass
    assert "recovery" in p                        # login demoted to recovery-only


@pytest.mark.browser
async def test_agent_builds_with_browser_tools(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)
    await session.start()
    try:
        agent = build_agent(session, settings)
        assert agent is not None  # compiled graph
    finally:
        await session.stop()


def test_steer_predicate_gates_only_risky_clicks():
    from qa_agent.agent import _should_gate_click
    from types import SimpleNamespace
    risky = SimpleNamespace(tool_call={"name": "click", "args": {"description": "Delete project"}})
    safe = SimpleNamespace(tool_call={"name": "click", "args": {"description": "Open builder"}})
    assert _should_gate_click(risky) is True
    assert _should_gate_click(safe) is False
