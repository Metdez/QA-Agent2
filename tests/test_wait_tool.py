"""The `wait` tool must be registered, clamp to the per-call cap, and honor the per-run budget.
No browser: `asyncio.sleep` is patched and the session's page/snapshot are stubbed."""

import asyncio

from qa_agent.browser.session import BrowserSession
from qa_agent.browser.tools import _WAIT_BUDGET_S, _WAIT_CAP_S, make_browser_tools
from qa_agent.config import Settings


def _stub_session(tmp_path):
    """A BrowserSession that was never .start()ed; stub only what `wait` touches."""
    session = BrowserSession(headless=True, artifacts_dir=tmp_path)

    async def fake_snapshot():
        return []

    session.build_snapshot = fake_snapshot
    session.page = type("P", (), {"url": "https://example.test"})()
    return session


async def test_wait_registered_and_clamps(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = _stub_session(tmp_path)

    slept: list[int] = []

    async def fake_sleep(s):
        slept.append(s)

    monkeypatch.setattr(asyncio, "sleep", fake_sleep)

    tools = {t.name: t for t in make_browser_tools(session, settings)}
    assert "wait" in tools  # registration

    out = await tools["wait"].ainvoke({"seconds": 999, "reason": "slow chat"})
    assert slept == [_WAIT_CAP_S]  # 999 clamped to the 30s cap
    assert "waited 30s" in out
    assert session._wait_spent == _WAIT_CAP_S


async def test_wait_budget_backstop(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    settings = Settings(headless=True, artifacts_dir=tmp_path)
    session = _stub_session(tmp_path)
    session._wait_spent = _WAIT_BUDGET_S  # budget already exhausted

    slept: list[int] = []
    monkeypatch.setattr(asyncio, "sleep", lambda s: slept.append(s))

    tools = {t.name: t for t in make_browser_tools(session, settings)}
    out = await tools["wait"].ainvoke({"seconds": 30, "reason": "still loading"})
    assert "budget exhausted" in out
    assert slept == []  # no further sleeping once the ceiling is hit
