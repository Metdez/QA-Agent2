"""Query purifier: purifies a query to remove unnecessary information and split it into smaller queries."""

import asyncio
import logging

from enlaye_core.llm import LlmRequest, call_llm
from enlaye_core.utils import Message
from pydantic import BaseModel

from chat.desired_output import DesiredOutput, desired_output_preprocess_hint

logger = logging.getLogger(__name__)

# Must match LlmRequest.max_tokens for purify_query — prompt explains this budget to the model.
PURIFY_MAX_OUTPUT_TOKENS = 1024

_PURIFY_SYSTEM_PROMPT_TEMPLATE = """\
You are a query decomposition engine for a construction document search system.

Your job is to take the user's message and produce {min_sub}-{max_sub} focused retrieval queries
that can be run in parallel against a vector and keyword search index.

The user chose this for the final answer (not for search): {desired_hint}
Use it only to interpret why they might mention tables, charts, lists, etc. —
sub_queries must remain search-oriented strings with no format or layout instructions.

Hard output limit:
- Your entire reply is capped at {max_output_tokens} output tokens. If you write too much, the response will be truncated mid-JSON and will fail.
- Adapt to this limit: compact JSON only (no markdown fences, no commentary). Prefer a single line or minimal whitespace.
- Keep each string in the array short: terse search-oriented phrases (typically a few words to one short line each), not long sentences or duplicated wording.

Rules:
- Strip all format instructions ("give me a table", "bullet points", "summarize")
- Strip all output structure requests ("first do X, then Y")
- Strip all non-retrievable context ("based on what we discussed")
- Each sub-query must be standalone, self-contained, and good for keyword + semantic search
- Use prior gaps from conversation history to try different angles if a previous
  search on this topic found little
- For deep retrieval ({max_sub} allowed): prefer distinct angles (disciplines, synonyms,
  contract sections) over repeating the same idea.
- When min_sub is greater than 1, you MUST return at least min_sub distinct sub_queries (never fewer).

Good example:
User message: "Give me a table showing how liquidated damages are calculated
for each milestone delay, and make sure to include the cure period"

Sub-queries:
  1. "liquidated damages calculation methodology milestones"
  2. "liquidated damages rates per day delay"
  3. "cure period notice requirements before liquidated damages apply"

Bad example (do NOT do this):
  1. "give me a table of liquidated damages"  ← format noise
  2. "liquidated damages and cure period"     ← too broad, combined

You MUST respond with exactly one JSON object and no other text. The object MUST match this shape:
{{"sub_queries": ["string", "string", ...]}}

No explanation, no markdown, just the JSON object."""


class _PurifyResponse(BaseModel):
    sub_queries: list[str]


async def purify_query(
    query: str,
    conversation_history: list[Message] | None,
    desired_output: DesiredOutput = "default",
    *,
    min_sub_queries: int = 1,
    max_sub_queries: int = 5,
) -> _PurifyResponse:
    """Purify a query to remove unnecessary information and split it into smaller queries.

    Returns a list of smaller queries.
    """
    user_message = f"Query: {query}"
    if conversation_history:
        lines = [f"{m.role}: {m.content}" for m in conversation_history]
        history_text = "\n".join(lines)
        user_message = f"Conversation history (for gap awareness):\n{history_text}\n\n{user_message}"

    system_prompt = _PURIFY_SYSTEM_PROMPT_TEMPLATE.format(
        max_output_tokens=PURIFY_MAX_OUTPUT_TOKENS,
        desired_hint=desired_output_preprocess_hint(desired_output),
        min_sub=min_sub_queries,
        max_sub=max_sub_queries,
    )

    request = LlmRequest(
        system_prompt=system_prompt,
        query=user_message,
        max_tokens=PURIFY_MAX_OUTPUT_TOKENS,
        temperature=0.0,
    )

    raw = await asyncio.to_thread(call_llm, request, "sonnet")

    try:
        return _PurifyResponse.model_validate_json(raw.strip())
    except Exception:
        logger.warning(
            "purify_query: failed to parse JSON response %r, defaulting to empty list",
            raw,
        )
        return _PurifyResponse(sub_queries=[])
