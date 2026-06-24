"""LangGraph node: classify query as RAG vs direct chat."""

import logging
from typing import Any

from chat.depth import boost_top_k_deep, scaled_top_k_for_search_depth

from ..preprocessing import classify_query
from ..state import QueryWorkflowState

logger = logging.getLogger(__name__)


async def classify_query_node(state: QueryWorkflowState) -> dict[str, Any]:
    response = await classify_query(
        state["query"],
        state["conversation_history"],
        state["files"],
    )
    logger.info("classify_query: response=%s", response)

    if not state["files"] and not state["project_id"]:
        logger.info("classify_query_node: no_active_files — RAG retrieval skipped; ")
        return {
            "route": "direct",
            "suggest_new_chat": response.suggest_new_chat,
            "direct_reason": "no_active_files",
            "effective_output_depth": response.output_depth,
            "effective_search_depth": response.search_depth,
        }

    top_k_combined = scaled_top_k_for_search_depth(
        state["top_k_combined"],
        response.search_depth,
    )
    if response.search_depth == "deep":
        top_k_combined = boost_top_k_deep(top_k_combined)

    return {
        "route": response.route,
        "suggest_new_chat": response.suggest_new_chat,
        "direct_reason": response.direct_reason,
        "effective_output_depth": response.output_depth,
        "effective_search_depth": response.search_depth,
        "top_k_combined": top_k_combined,
    }
