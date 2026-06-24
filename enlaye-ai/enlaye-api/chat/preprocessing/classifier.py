"""Query classifier: determines whether a query requires RAG or can be answered from history."""

import asyncio
import logging
from typing import Literal

from enlaye_core.llm import LlmRequest, call_llm
from enlaye_core.rag import FileInput
from enlaye_core.utils import Message
from pydantic import BaseModel, ConfigDict, Field

from chat.depth import OutputDepth, SearchDepth

logger = logging.getLogger(__name__)

_CLASSIFY_SYSTEM_PROMPT = """\
You are the intent router for a construction risk analysis assistant.

Given the conversation history and the latest user message, classify the message
into one of two routes:

- "rag": the message has a clear retrieval intent that can be decomposed into
  parallel document search queries. The message may contain format
  instructions (e.g. "give me a table") but at its core it is asking for
  specific information from uploaded project documents.
  This includes high-level overview requests (e.g. "what is this contract
  about?", "give me a project overview", "summarize the global information")
  when active files are present: these should be decomposed into a few focused
  retrieval sub-queries and routed to "rag", not "direct".

- "direct": the message should be answered directly without document retrieval.
  This includes:
    - Conversational or clarification messages
    - Questions answerable from the conversation history
    - Multi-step instructions or planning requests that need to be broken into
      smaller steps first (e.g. "first understand the project scope, then find
      all delay clauses, then compare them" — tell the user to start with the
      first step)
    - Requests that are too broad or ambiguous to retrieve against usefully,
      even after decomposition (e.g. no concrete subject, conflicting goals,
      or impossible scope)

Also detect if the topic has significantly shifted from the conversation history.
If so, set suggest_new_chat to true and route to "direct".

Additionally set (same message in any language — infer from meaning, not English keywords):

- "output_depth": "brief" | "standard" | "expansive"
  - brief: greetings, yes/no, tiny clarifications, or the user explicitly wants something short.
  - standard: default when unsure.
  - expansive: multi-part analysis, compare/list/audit, "explain in detail", board-level thoroughness.

- "search_depth": "standard" | "deep"
  - standard: typical document questions; default when unsure.
  - deep: broad coverage, many angles, or exhaustive scan across documents
    (still decomposable into parallel sub-queries).

Respond only with a JSON object strictly matching this schema:
{ "route": only "rag" or "direct", "suggest_new_chat": bool, "direct_reason": only "conversational" | "too_complex", default to "conversational", "output_depth": only "brief" | "standard" | "expansive", "search_depth": only "standard" | "deep" }

No explanation, no markdown, just the JSON object."""


class ClassifyQueryResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")

    route: Literal["rag", "direct"]
    suggest_new_chat: bool = False
    direct_reason: Literal["conversational", "too_complex"] | None = None
    output_depth: OutputDepth = Field(default="standard")
    search_depth: SearchDepth = Field(default="standard")


async def classify_query(
    query: str,
    conversation_history: list[Message] | None,
    files: list[FileInput] | None = None,
) -> ClassifyQueryResponse:
    """Classify whether a query requires RAG or can be answered from history alone.

    Serializes conversation history explicitly into the prompt so the model treats
    it as input data to analyse rather than a live conversation to continue.

    Returns route plus output_depth and search_depth for downstream nodes.
    """
    user_message = f"Query: {query}"
    if conversation_history:
        lines = [f"{m.role}: {m.content}" for m in conversation_history]
        history_text = "\n".join(lines)
        user_message = f"Conversation history:\n{history_text}\n\n{user_message}"

    if files:
        files_text = "\n".join([f"{f.file_name}" for f in files])
        user_message = f"Active files:\n{files_text}\n\n{user_message}"

    request = LlmRequest(
        system_prompt=_CLASSIFY_SYSTEM_PROMPT,
        query=user_message,
        max_tokens=320,
        temperature=0.0,
    )

    raw = await asyncio.to_thread(call_llm, request, "sonnet")

    try:
        return ClassifyQueryResponse.model_validate_json(raw.strip())
    except Exception:
        logger.warning(
            "classify_query: failed to parse JSON response %r, defaulting to RAG", raw
        )
        return ClassifyQueryResponse(
            route="rag",
            suggest_new_chat=False,
            direct_reason=None,
            output_depth="standard",
            search_depth="standard",
        )
