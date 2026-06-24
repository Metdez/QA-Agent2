"""LangGraph node: parallel retrieve + draft per sub-query."""

import asyncio

from enlaye_core.llm import LlmRequest, call_llm
from enlaye_core.rag.pipeline import _build_system_prompt, retrieve_and_rerank

from chat.depth import draft_max_tokens_for_search_depth

from ..helpers import (
    format_retrieved_sources_xml,
)
from ..state import QueryWorkflowState, SubRagResult
from .guardrails import SOURCE_GROUNDED_GUARDRAILS

MINI_SYNTHESIS_SYSTEM_PROMPT = """You extract factual notes from project document excerpts for one sub-question only.

Rules:
- Output concise bullet points of facts supported by the excerpts.
- Do not answer the user's full original message—only what the sub-question asks.
- Do not include citations, source numbers, or page references in your output.
- If the excerpts lack relevant information, reply with a single line: No relevant excerpts."""


def normalize_sub_queries(state: QueryWorkflowState) -> list[str]:
    return state["sub_queries"] or [state["query"]]


def build_sub_query_prompt(original_query: str, sub_query: str) -> str:
    return (
        f"Original user message (context only; do not answer it):\n{original_query}\n\n"
        f"Sub-question — extract notes only for this:\n{sub_query}"
    )


async def _run_sub_query(
    state: QueryWorkflowState,
    sub_query: str,
) -> SubRagResult:
    retrieved = await retrieve_and_rerank(
        query=sub_query,
        files=state["files"],
        session_factory=state["session_factory"],
        top_k_combined=state["top_k_combined"],
        reranker_config=state["reranker_config"],
        project_id=state["project_id"],
    )
    if not retrieved.contexts:
        return {
            "sub_query": sub_query,
            "retrieved": retrieved,
            "draft": "No relevant excerpts.",
        }

    sources_xml = format_retrieved_sources_xml(retrieved.contexts)
    draft_max = draft_max_tokens_for_search_depth(state["effective_search_depth"])
    request = LlmRequest(
        system_prompt=(
            f"{_build_system_prompt(state['project_name'], state['locale'])}\n"
            f"{SOURCE_GROUNDED_GUARDRAILS}"
        ),
        query=build_sub_query_prompt(state["query"], sub_query),
        sources=sources_xml,
        conversation_history=None,
        max_tokens=draft_max,
        temperature=0.0,
    )
    # Keep expensive model usage for final synthesis only.
    draft = await asyncio.to_thread(call_llm, request, "haiku")
    return {
        "sub_query": sub_query,
        "retrieved": retrieved,
        "draft": draft,
    }


async def multi_rag_node(state: QueryWorkflowState) -> dict:
    sub_queries = normalize_sub_queries(state)
    results = await asyncio.gather(*[_run_sub_query(state, sq) for sq in sub_queries])
    return {"sub_rag_results": list(results)}
