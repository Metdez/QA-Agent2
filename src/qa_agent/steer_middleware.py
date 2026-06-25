"""Middleware that injects free-form human-steering messages into a running agent.

Before each model call it drains the run's SteerChannel.messages queue and appends them as
HumanMessages (via the add_messages reducer), so an operator can redirect a live agent at
any time — the guidance lands at the next model turn. No interrupt/pause needed; the
approval-gate flow (interrupt_on) is separate and unaffected."""
from langchain.agents.middleware.types import AgentMiddleware
from langchain_core.messages import HumanMessage
from langgraph.config import get_config

from qa_agent.steering import STEER_CHANNELS


class SteerInjectionMiddleware(AgentMiddleware):
    async def abefore_model(self, state, runtime):
        try:
            cfg = get_config()
        except RuntimeError:
            return None  # not inside a graph run (e.g. unit context) — nothing to inject
        thread_id = (cfg.get("configurable") or {}).get("thread_id")
        ch = STEER_CHANNELS.get(thread_id) if thread_id else None
        if ch is None:
            return None
        msgs = ch.drain_messages()
        if not msgs:
            return None
        return {"messages": [
            HumanMessage(content=f"[Steering from human operator]: {m}") for m in msgs]}
