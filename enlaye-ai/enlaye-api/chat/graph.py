"""LangGraph-based agentic workflow for /chat/query."""

import logging
from collections.abc import Callable
from typing import Any
from uuid import UUID

from enlaye_core.db import SessionFactory
from enlaye_core.llm import ModelChoice
from enlaye_core.rag.pipeline import FileInput, RagPipelineResult
from enlaye_core.rag.reranking import RerankerConfig
from enlaye_core.utils import Message
from langgraph.graph import END, START, StateGraph
from langgraph.graph.state import CompiledStateGraph

from .desired_output import DesiredOutput
from .nodes import (
    classify_query_node,
    generate_chat_node,
    multi_rag_node,
    purify_query_node,
    synthesize_node,
)
from .state import QueryWorkflowState

logger = logging.getLogger(__name__)


def _route_after_classify(state: QueryWorkflowState) -> str:
    return "purify_query" if state["route"] == "rag" else "generate_chat_node"


def _build_graph() -> CompiledStateGraph[Any, Any, Any, Any]:
    # pyrefly: ignore[bad-specialization]
    builder: StateGraph[QueryWorkflowState] = StateGraph(QueryWorkflowState)

    # pyrefly: ignore[no-matching-overload]
    builder.add_node("classify_query", classify_query_node)
    # pyrefly: ignore[no-matching-overload]
    builder.add_node("purify_query", purify_query_node)
    # pyrefly: ignore[no-matching-overload]
    builder.add_node("multi_rag_node", multi_rag_node)
    # pyrefly: ignore[no-matching-overload]
    builder.add_node("synthesize_node", synthesize_node)
    # pyrefly: ignore[no-matching-overload]
    builder.add_node("generate_chat_node", generate_chat_node)

    builder.add_edge(START, "classify_query")
    builder.add_conditional_edges(
        "classify_query",
        _route_after_classify,
        {"purify_query": "purify_query", "generate_chat_node": "generate_chat_node"},
    )
    builder.add_edge("purify_query", "multi_rag_node")
    builder.add_edge("multi_rag_node", "synthesize_node")
    builder.add_edge("synthesize_node", END)
    builder.add_edge("generate_chat_node", END)

    return builder.compile()  # pyrefly: ignore[bad-return]


_graph: CompiledStateGraph[Any, Any, Any, Any] = _build_graph()

# with open("rag_graph.png", "wb") as f:
#    f.write(_graph.get_graph().draw_mermaid_png())


async def run_query_workflow(
    query: str,
    files: list[FileInput] | None,
    session_factory: SessionFactory,
    conversation_history: list[Message] | None = None,
    top_k_combined: int = 50,
    reranker_config: RerankerConfig | None = None,
    project_name: str = "Project",
    locale: str = "en",
    model: ModelChoice = "sonnet",
    desired_output: DesiredOutput = "default",
    on_token: Callable[[str], None] | None = None,
    project_id: UUID | None = None,
) -> RagPipelineResult:
    """Run the LangGraph query workflow.

    Classifies the query, then routes to RAG (multi sub-query retrieve + draft +
    synthesize) or chat-only generation depending on whether document retrieval
    is needed.
    """
    initial_state: QueryWorkflowState = {
        "query": query,
        "files": files,
        "project_id": project_id,
        "session_factory": session_factory,
        "conversation_history": conversation_history,
        "top_k_combined": top_k_combined,
        "reranker_config": reranker_config,
        "project_name": project_name,
        "locale": locale,
        "model": model,
        "desired_output": desired_output,
        "effective_output_depth": "standard",
        "effective_search_depth": "standard",
        "route": "rag",
        "suggest_new_chat": False,
        "direct_reason": None,
        "sub_queries": None,
        "sub_rag_results": None,
        "result": None,
        "stream_token_callback": on_token,
    }

    final_state = await _graph.ainvoke(initial_state)
    result: RagPipelineResult | None = final_state.get("result")

    if result is None:
        logger.error("run_query_workflow: graph returned no result")
        return RagPipelineResult(
            response="An error occurred while processing your query.",
            contexts=[],
            retrieval_count=0,
        )

    return result
