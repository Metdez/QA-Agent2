"""LangGraph node: direct chat generation without document retrieval."""

import asyncio
from typing import Any, Literal

from enlaye_core.llm import LlmRequest, call_llm, call_llm_stream
from enlaye_core.rag.pipeline import RagPipelineResult

from chat.depth import (
    direct_max_tokens_and_length_clause,
    direct_primary_behavior_clause,
)
from chat.desired_output import append_desired_output

from ..state import QueryWorkflowState
from .guardrails import SOURCE_GROUNDED_GUARDRAILS

DirectReason = Literal["conversational", "too_complex", "no_active_files"]

_CHAT_BASE_TEMPLATE = """\
You are the AI assistant for project "{project_name}".

Direct route (important):
- For this turn the system did not attach fresh retrieved document excerpts. That is a routing choice for this message (e.g. conversational or planning), not a product limitation.
- Never claim you cannot access project files, uploads, or documents, and never say you are not allowed to use them. Those statements would be false.
- If the user needs answers tied to specific file content, invite them to ask a concrete, document-focused question next—without apologizing for lacking access or implying you are blocked from files.

How to use your inputs (same structure as the runtime sends to the model):
- Prior conversation turns may appear as earlier messages and/or inside a <conversation_history> block. Use them for continuity, resolved references, and follow-ups—do not ignore relevant prior context.
- When the user's message includes <retrieved_sources>...</retrieved_sources>, ground factual claims on that content. If that block is absent, do not invent document text or quote passages you were not given.
- The latest user request is in <current_query>...</current_query> (or as the final user turn when no tags are used).

Primary behavior:
- If the user request is clear and answerable without document retrieval, answer directly.
- If the request is ambiguous or missing key details, ask 1-3 targeted clarifying questions before a full answer.
{primary_behavior}- Output length: {length_clause}
- Avoid needless repetition and filler disclaimers.

Safety and honesty:
- Do not invent project facts, document contents, or completed actions.
- If information is missing, say so clearly and ask for the minimum needed details.

---
Mode-specific instructions for this turn:
"""

# One focused system block per classifier reason (direct route).
_PROMPTS_BY_DIRECT_REASON: dict[DirectReason, str] = {
    "conversational": """\
The user message was routed as conversational (small talk, clarification, or something answerable from chat alone).

Instructions:
- Use a natural, collaborative tone; mirror the user's level of formality.
- Prefer short, direct answers; use the conversation history for continuity.
- Do not invent quotes from documents; if they need excerpt-level detail, suggest a specific follow-up question about the documents (still without saying you lack file access).""",
    "no_active_files": """\
The user message was routed because no active files were selected in the UI.

Instructions:
- Tell the user that no documents are currently selected for this chat.
- Ask them to select the most relevant documents (contract/spec/RFI/risk register clauses, etc.) using the file picker.
- Then ask them to re-ask their question, or (if they already know what they need) to specify which document types or sections to include.
""",
    "too_complex": """\
You are a construction risk analysis assistant. The user has asked something
that requires multiple sequential steps before document retrieval will be useful.

Do not attempt to retrieve documents or answer all parts at once.
Instead: acknowledge what they're trying to do, explain briefly why breaking
it into steps will give better results, and suggest the first concrete step
they should take as a follow-up question.

Be conversational and helpful — this is a collaborative research session,
not a rejection.""",
}

_SUGGEST_NEW_CHAT_SUFFIX = """

New-chat hint:
- suggest_new_chat is true: end with one short sentence suggesting that starting a new chat could keep topics organized (optional tone, not pushy)."""


def _build_direct_chat_system_prompt(
    project_name: str,
    direct_reason: DirectReason | None,
    suggest_new_chat: bool,
    *,
    primary_behavior: str,
    length_clause: str,
) -> str:
    reason: DirectReason = direct_reason or "conversational"
    mode_block = _PROMPTS_BY_DIRECT_REASON[reason]
    base = _CHAT_BASE_TEMPLATE.format(
        project_name=project_name,
        primary_behavior=primary_behavior,
        length_clause=length_clause,
    )
    suffix = _SUGGEST_NEW_CHAT_SUFFIX if suggest_new_chat else ""
    return base + mode_block + suffix + "\n" + SOURCE_GROUNDED_GUARDRAILS


async def generate_chat_node(state: QueryWorkflowState) -> dict[str, Any]:
    max_tokens, length_clause = direct_max_tokens_and_length_clause(
        state["effective_output_depth"],
        state["desired_output"],
    )
    primary_behavior = direct_primary_behavior_clause(state["effective_output_depth"])
    direct_system = _build_direct_chat_system_prompt(
        project_name=state["project_name"],
        direct_reason=state["direct_reason"],
        suggest_new_chat=state["suggest_new_chat"],
        primary_behavior=primary_behavior,
        length_clause=length_clause,
    )
    request = LlmRequest(
        system_prompt=append_desired_output(direct_system, state["desired_output"]),
        query=state["query"],
        conversation_history=state["conversation_history"],
        max_tokens=max_tokens,
        temperature=0.0,
    )

    stream_callback = state.get("stream_token_callback")
    if stream_callback is None:
        response = await asyncio.to_thread(call_llm, request, state["model"])
    else:
        emit_chunk = stream_callback
        chunks = []

        def _collect_streamed_text() -> str:
            for chunk in call_llm_stream(request, state["model"]):
                chunks.append(chunk)
                emit_chunk(chunk)
            return "".join(chunks)

        response = await asyncio.to_thread(_collect_streamed_text)

    return {
        "result": RagPipelineResult(
            response=response,
            contexts=[],
            retrieval_count=0,
        )
    }
