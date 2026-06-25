from deepagents import create_deep_agent
from langchain.agents.middleware import InterruptOnConfig
from langgraph.checkpoint.memory import InMemorySaver

from qa_agent.browser.middleware import ImageTrimMiddleware
from qa_agent.steer_middleware import SteerInjectionMiddleware
from qa_agent.browser.session import BrowserSession
from qa_agent.browser.tools import make_browser_tools
from qa_agent.config import Settings
from qa_agent.guardrails import classify_action
from qa_agent.model import build_model
from qa_agent.prompts import QA_SYSTEM_PROMPT
from qa_agent.report.schema import QAReport


def _should_gate_click(req) -> bool:
    """Pause only for destructive/outbound clicks; let safe clicks run uninterrupted.
    `req` is a LangGraph ToolCallRequest; `req.tool_call["args"]["description"]` is the
    human-visible click intent the agent passes."""
    description = (req.tool_call.get("args") or {}).get("description", "")
    return classify_action(description) != "safe"


def build_agent(session: BrowserSession, settings: Settings):
    """Assemble the DeepAgents QA agent bound to a live BrowserSession."""
    interrupt_on = None
    if settings.enable_steering:
        interrupt_on = {
            "click": InterruptOnConfig(
                allowed_decisions=["approve", "edit", "reject", "respond"],
                when=_should_gate_click,
            )
        }
    # Couple the tool's block-bypass to the gate from a single value: the tool only skips
    # its hard block when the approval gate is actually installed. They cannot desync.
    tools = make_browser_tools(session, settings, gate_risky_clicks=interrupt_on is not None)
    middleware = [ImageTrimMiddleware(keep=2)]
    if settings.enable_steering:
        middleware.append(SteerInjectionMiddleware())
    return create_deep_agent(
        model=build_model(settings),
        tools=tools,
        system_prompt=QA_SYSTEM_PROMPT,
        response_format=QAReport,
        middleware=middleware,
        checkpointer=InMemorySaver(),
        interrupt_on=interrupt_on,
    )
