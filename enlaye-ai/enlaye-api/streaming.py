"""Shared NDJSON streaming helpers for FastAPI query endpoints."""

import asyncio
import json
import logging
from collections.abc import Callable, Coroutine
from typing import Any

from enlaye_core.rag import RetrievedContext
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

logger = logging.getLogger(__name__)


class NdjsonStreamChunk(BaseModel):
    """One NDJSON line: token deltas, final payload, client-visible error, or stream end."""

    type: str
    content: str | None = None
    response: str | None = None
    contexts: list[RetrievedContext] | None = None
    retrieval_count: int | None = None


def on_token_enqueue(queue: asyncio.Queue[dict]) -> Callable[[str], None]:
    """Thread-safe callback that enqueues token chunks (for LLM threads calling into asyncio)."""
    loop = asyncio.get_running_loop()

    def on_token(token: str) -> None:
        loop.call_soon_threadsafe(
            queue.put_nowait,
            NdjsonStreamChunk(type="token", content=token).model_dump(),
        )

    return on_token


async def put_stream_final(
    queue: asyncio.Queue[dict],
    *,
    response: str,
    contexts: list[RetrievedContext],
    retrieval_count: int,
) -> None:
    await queue.put(
        NdjsonStreamChunk(
            type="final",
            response=response,
            contexts=contexts,
            retrieval_count=retrieval_count,
        ).model_dump(mode="json")
    )


async def put_stream_error(queue: asyncio.Queue[dict], error: BaseException) -> None:
    logger.error(
        "NDJSON stream background failed",
        exc_info=(type(error), error, error.__traceback__),
    )
    await queue.put(
        NdjsonStreamChunk(
            type="error", content="An unexpected error occurred."
        ).model_dump()
    )


async def put_stream_done(queue: asyncio.Queue[dict]) -> None:
    await queue.put(NdjsonStreamChunk(type="done").model_dump())


def ndjson_streaming_response(
    background: Callable[[asyncio.Queue[dict]], Coroutine[Any, Any, None]],
) -> StreamingResponse:
    """Run *background* with a queue; stream JSON lines until a chunk with type ``done``."""
    queue: asyncio.Queue[dict] = asyncio.Queue()
    task = asyncio.create_task(background(queue))

    async def event_stream():
        try:
            while True:
                item = await queue.get()
                yield json.dumps(item) + "\n"
                if item.get("type") == "done":
                    break
        finally:
            if not task.done():
                task.cancel()

    return StreamingResponse(event_stream(), media_type="application/x-ndjson")
