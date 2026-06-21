"""Shared LangGraph workflow state types."""

from typing import Callable, Literal, TypedDict
from uuid import UUID

from enlaye_core.db import SessionFactory
from enlaye_core.llm import ModelChoice
from enlaye_core.rag.pipeline import (
    FileInput,
    RagPipelineResult,
    RetrieveAndRerankResult,
)
from enlaye_core.rag.reranking import RerankerConfig
from enlaye_core.utils import Message

from .depth import OutputDepth, SearchDepth
from .desired_output import DesiredOutput


class SubRagResult(TypedDict):
    sub_query: str
    retrieved: RetrieveAndRerankResult
    draft: str


class QueryWorkflowState(TypedDict):
    query: str
    files: list[FileInput] | None
    project_id: UUID | None
    session_factory: SessionFactory
    conversation_history: list[Message] | None
    top_k_combined: int
    reranker_config: RerankerConfig | None
    project_name: str
    locale: str
    model: ModelChoice
    desired_output: DesiredOutput
    effective_output_depth: OutputDepth
    effective_search_depth: SearchDepth
    route: Literal["rag", "direct"]
    suggest_new_chat: bool
    direct_reason: (
        Literal[
            "conversational",
            "too_complex",
            "no_active_files",
        ]
        | None
    )
    sub_queries: list[str] | None
    sub_rag_results: list[SubRagResult] | None
    result: RagPipelineResult | None
    stream_token_callback: Callable[[str], None] | None
