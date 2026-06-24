"""Chat API router for agentic LangGraph-based query workflow."""

import asyncio
from uuid import UUID

from enlaye_core.db import AsyncSessionLocal
from enlaye_core.rag import (
    FileInput,
    Message,
    ModelChoice,
    RetrievedContext,
)
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from metrics import Metrics, add_as_llm_metric
from pydantic import BaseModel, model_validator
from streaming import (
    ndjson_streaming_response,
    on_token_enqueue,
    put_stream_done,
    put_stream_error,
    put_stream_final,
)

from chat.desired_output import DesiredOutput
from chat.graph import run_query_workflow
from chat.preprocessing import improve_query as improve_query_text

router = APIRouter(tags=["chat"])


class ChatQueryInput(BaseModel):
    """Input for agentic chat query endpoint."""

    query: str
    files: list[FileInput] | None = None
    project_id: UUID | None = None
    conversation_history: list[Message] | None = None
    top_k_combined: int = 50
    project_name: str = "Document"
    locale: str = "en"
    model: ModelChoice = "sonnet"
    desired_output: DesiredOutput = "default"
    metrics: Metrics

    @model_validator(mode="after")
    def validate_retrieval_mode(self) -> "ChatQueryInput":
        if (self.project_id is None) == (self.files is None):
            raise ValueError("Specify exactly one of project_id or files")
        return self


class ChatQueryResponse(BaseModel):
    """Response from agentic chat query endpoint."""

    response: str
    contexts: list[RetrievedContext]
    retrieval_count: int


class ImproveQueryInput(BaseModel):
    """Input for query-improvement endpoint."""

    query: str
    conversation_history: list[Message] | None = None
    desired_output: DesiredOutput = "default"
    locale: str = "en"
    metrics: Metrics


class ImproveQueryResponse(BaseModel):
    """Response for query-improvement endpoint."""

    response: str


@router.post("/query")
async def query(input: ChatQueryInput) -> ChatQueryResponse:
    """
    Execute an agentic chat query across multiple files.

    Classifies the query and routes to retrieval-based generation or
    chat-only generation as appropriate.

    Returns the generated response along with retrieved contexts.
    """
    add_as_llm_metric(input.metrics)

    result = await run_query_workflow(
        query=input.query,
        files=input.files,
        session_factory=AsyncSessionLocal,
        conversation_history=input.conversation_history,
        top_k_combined=input.top_k_combined,
        project_name=input.project_name,
        locale=input.locale,
        model=input.model,
        desired_output=input.desired_output,
        project_id=input.project_id,
    )

    return ChatQueryResponse(
        response=result.response,
        contexts=result.contexts,
        retrieval_count=result.retrieval_count,
    )


@router.post("/query/stream")
async def query_stream(input: ChatQueryInput) -> StreamingResponse:
    """
    Execute an agentic chat query and stream generated text chunks as NDJSON.
    """
    add_as_llm_metric(input.metrics)

    async def background(queue: asyncio.Queue[dict]) -> None:
        try:
            result = await run_query_workflow(
                query=input.query,
                files=input.files,
                session_factory=AsyncSessionLocal,
                conversation_history=input.conversation_history,
                top_k_combined=input.top_k_combined,
                project_name=input.project_name,
                locale=input.locale,
                model=input.model,
                desired_output=input.desired_output,
                on_token=on_token_enqueue(queue),
                project_id=input.project_id,
            )
            await put_stream_final(
                queue,
                response=result.response,
                contexts=result.contexts,
                retrieval_count=result.retrieval_count,
            )
        except Exception as error:
            await put_stream_error(queue, error)
        finally:
            await put_stream_done(queue)

    return ndjson_streaming_response(background)


@router.post("/improve-query")
async def improve_query(input: ImproveQueryInput) -> ImproveQueryResponse:
    """
    Improve a query for agentic chat.
    """
    add_as_llm_metric(input.metrics)

    improved_query = await improve_query_text(
        query=input.query,
        conversation_history=input.conversation_history,
        desired_output=input.desired_output,
        locale=input.locale,
    )
    return ImproveQueryResponse(
        response=improved_query,
    )
