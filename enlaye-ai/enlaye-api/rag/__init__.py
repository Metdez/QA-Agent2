"""RAG API router for document retrieval and generation."""

import asyncio
from uuid import UUID

from enlaye_core.db import AsyncSessionLocal
from enlaye_core.llm import ModelChoice
from enlaye_core.rag import (
    FileInput,
    Message,
    ModelChoice,
    RetrievedContext,
    run_rag_pipeline,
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

router = APIRouter(tags=["rag"])


class RagQueryInput(BaseModel):
    """Input for RAG query endpoint."""

    query: str
    files: list[FileInput] | None = None
    project_id: UUID | None = None
    conversation_history: list[Message] | None = None
    top_k_combined: int = 50
    project_name: str = "Document"
    locale: str = "en"
    model: ModelChoice = "sonnet"
    metrics: Metrics

    @model_validator(mode="after")
    def validate_retrieval_mode(self) -> "RagQueryInput":
        if (self.project_id is None) == (self.files is None):
            raise ValueError("Specify exactly one of project_id or files")
        return self


class RagQueryResponse(BaseModel):
    """Response from RAG query endpoint."""

    response: str
    contexts: list[RetrievedContext]
    retrieval_count: int


@router.post("/query")
async def query(input: RagQueryInput) -> RagQueryResponse:
    """
    Execute a RAG query across multiple files.

    Returns the generated response along with retrieved contexts and metadata.
    """
    add_as_llm_metric(input.metrics)

    result = await run_rag_pipeline(
        query=input.query,
        files=input.files,
        session_factory=AsyncSessionLocal,
        conversation_history=input.conversation_history,
        top_k_combined=input.top_k_combined,
        project_name=input.project_name,
        locale=input.locale,
        model=input.model,
        project_id=input.project_id,
    )

    return RagQueryResponse(
        response=result.response,
        contexts=result.contexts,
        retrieval_count=result.retrieval_count,
    )


@router.post("/query/stream")
async def query_stream(input: RagQueryInput) -> StreamingResponse:
    """
    Execute a RAG query and stream generated text chunks as NDJSON.
    """
    add_as_llm_metric(input.metrics)

    async def background(queue: asyncio.Queue[dict]) -> None:
        try:
            result = await run_rag_pipeline(
                query=input.query,
                files=input.files,
                session_factory=AsyncSessionLocal,
                conversation_history=input.conversation_history,
                top_k_combined=input.top_k_combined,
                project_name=input.project_name,
                locale=input.locale,
                model=input.model,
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
