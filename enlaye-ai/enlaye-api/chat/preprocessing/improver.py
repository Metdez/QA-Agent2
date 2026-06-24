"""Query improver: rewrites user prompts into clearer UI-facing prompts."""

import asyncio
import logging

from enlaye_core.llm import LlmRequest, call_llm
from enlaye_core.utils import Message
from pydantic import BaseModel

from chat.desired_output import DesiredOutput, desired_output_preprocess_hint

logger = logging.getLogger(__name__)


class _ImproveQueryResponse(BaseModel):
    improved_query: str


_UI_LANGUAGE: dict[str, str] = {
    "en": "English.",
    "es": "Spanish.",
    "fr": "French.",
}

_IMPROVE_QUERY_SYSTEM_PROMPT_TEMPLATE = """\
You rewrite user prompts for a construction risk analysis assistant.

The user selected this answer format for their next send (when they submit): {desired_hint}
Use it only to sharpen intent (e.g. why they care about structure); do not pad the rewrite with redundant format boilerplate.

Goal:
- Return one improved prompt that is clearer, more actionable, and more likely to produce a high-quality answer.

Rules:
- Preserve the user's original intent (do not change scope).
- Guess the language of the original query and return the improved query in the same language.
- If you're unsure about the language, then fallback to {ui_language}.
- Keep it concise (typically 1-4 sentences).
- Include practical specificity when missing (document types, clause focus, risk dimensions, timeframe).
- If the original is already strong, return a lightly polished version.
- Do NOT output explanations, tips, bullets, or markdown.

Return JSON only with this exact shape:
{{"improved_query":"..."}}
"""


async def improve_query(
    query: str,
    conversation_history: list[Message] | None,
    desired_output: DesiredOutput = "default",
    locale: str = "en",
) -> str:
    """Rewrite a user query into a clearer, UI-facing improved prompt."""
    user_message = f"Original query:\n{query}"
    if conversation_history:
        lines = [f"{m.role}: {m.content}" for m in conversation_history]
        history_text = "\n".join(lines)
        user_message = f"Conversation history (optional context):\n{history_text}\n\n{user_message}"

    ui_language = _UI_LANGUAGE.get(locale, "")
    lang_instr = f"- {ui_language}\n" if ui_language else "- English.\n"
    system_prompt = _IMPROVE_QUERY_SYSTEM_PROMPT_TEMPLATE.format(
        desired_hint=desired_output_preprocess_hint(desired_output),
        ui_language=lang_instr,
    )

    request = LlmRequest(
        system_prompt=system_prompt,
        query=user_message,
        max_tokens=512,
        temperature=0.0,
    )

    raw = await asyncio.to_thread(call_llm, request, "sonnet")

    try:
        parsed = _ImproveQueryResponse.model_validate_json(raw.strip())
        improved = parsed.improved_query.strip()
        return improved or query
    except Exception:
        logger.warning(
            "improve_query: failed to parse JSON response %r, returning original query",
            raw,
        )
        return query
