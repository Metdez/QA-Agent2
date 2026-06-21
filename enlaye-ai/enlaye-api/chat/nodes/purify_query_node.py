"""LangGraph node: decompose query into sub-queries for retrieval."""

import logging
from typing import Any

from chat.depth import clamp_sub_queries, purifier_sub_query_bounds

from ..preprocessing import purify_query
from ..state import QueryWorkflowState

logger = logging.getLogger(__name__)


async def purify_query_node(state: QueryWorkflowState) -> dict[str, Any]:
    min_sub_queries, max_sub_queries = purifier_sub_query_bounds(state["effective_search_depth"])

    response = await purify_query(
        state["query"],
        state["conversation_history"],
        desired_output=state["desired_output"],
        min_sub_queries=min_sub_queries,
        max_sub_queries=max_sub_queries,
    )

    logger.info("purify_query: response=%s", response)

    sub_queries = clamp_sub_queries(
        response.sub_queries,
        max_sub_queries,
        state["query"],
    )
    return {
        "sub_queries": sub_queries,
    }
