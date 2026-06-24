from deepagents import create_deep_agent
from langgraph.checkpoint.memory import InMemorySaver

from qa_agent.browser.middleware import ImageTrimMiddleware
from qa_agent.browser.session import BrowserSession
from qa_agent.browser.tools import make_browser_tools
from qa_agent.config import Settings
from qa_agent.model import build_model
from qa_agent.prompts import QA_SYSTEM_PROMPT
from qa_agent.report.schema import QAReport


def build_agent(session: BrowserSession, settings: Settings):
    """Assemble the DeepAgents QA agent bound to a live BrowserSession."""
    tools = make_browser_tools(session, settings)
    return create_deep_agent(
        model=build_model(settings),
        tools=tools,
        system_prompt=QA_SYSTEM_PROMPT,
        response_format=QAReport,
        middleware=[ImageTrimMiddleware(keep=2)],
        checkpointer=InMemorySaver(),
    )
