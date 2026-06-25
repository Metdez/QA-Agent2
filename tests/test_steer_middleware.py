import pytest
from langchain_core.messages import HumanMessage
from qa_agent.steer_middleware import SteerInjectionMiddleware
from qa_agent.steering import SteerChannel, STEER_CHANNELS


async def test_injects_drained_messages(monkeypatch):
    monkeypatch.setattr("qa_agent.steer_middleware.get_config",
                        lambda: {"configurable": {"thread_id": "t-mw"}})
    ch = SteerChannel(org="o")
    ch.messages.append("go to checkout")
    STEER_CHANNELS["t-mw"] = ch
    try:
        out = await SteerInjectionMiddleware().abefore_model({"messages": []}, None)
        assert out is not None
        msgs = out["messages"]
        assert len(msgs) == 1 and isinstance(msgs[0], HumanMessage)
        assert "go to checkout" in msgs[0].content
        assert ch.messages == []  # drained
    finally:
        STEER_CHANNELS.pop("t-mw", None)


async def test_no_messages_returns_none(monkeypatch):
    monkeypatch.setattr("qa_agent.steer_middleware.get_config",
                        lambda: {"configurable": {"thread_id": "t-empty"}})
    ch = SteerChannel(org="o")
    STEER_CHANNELS["t-empty"] = ch
    try:
        assert await SteerInjectionMiddleware().abefore_model({"messages": []}, None) is None
    finally:
        STEER_CHANNELS.pop("t-empty", None)


async def test_no_config_context_returns_none(monkeypatch):
    def _raise():
        raise RuntimeError("no config")
    monkeypatch.setattr("qa_agent.steer_middleware.get_config", _raise)
    assert await SteerInjectionMiddleware().abefore_model({"messages": []}, None) is None
