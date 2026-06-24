"""LangGraph node: merge retrievals and synthesize final answer."""

import asyncio
from typing import Any

from enlaye_core.llm import LlmRequest, call_llm, call_llm_stream
from enlaye_core.rag.pipeline import RagPipelineResult

from chat.depth import synthesis_max_tokens_and_length_clause
from chat.desired_output import append_desired_output

from ..helpers import (
    format_retrieved_sources_xml,
    merge_sub_retrievals,
    partial_research_notes_xml,
)
from ..state import QueryWorkflowState
from .guardrails import SOURCE_GROUNDED_GUARDRAILS

_UI_LANGUAGE: dict[str, str] = {
    "en": "English",
    "es": "Spanish",
    "fr": "French",
}

_SYNTHESIS_INSTRUCTIONS_TEMPLATE = """
You are a construction risk analysis assistant synthesizing research results
for a project professional.

You have received answers to several parallel research questions run against
the user's uploaded project documents. Your job is to:

1. SYNTHESIZE: Combine the sub-answers into a single, coherent response that
   directly addresses the user's original question. Apply any format the user
   requested (tables, bullet points, clause breakdowns, etc.) — read the
   original question carefully for format intent.

2. REFLECT: After your answer, honestly surface:
   - 2-3 specific follow-up queries or document types the user should explore next only if the user asks for it or if you find relevant information that is not covered in the sub-answers.

   Do not repeat follow-up suggestions already made in the conversation history.
   Do not speculate beyond what the sub-answers contain.
   If a sub-answer explicitly stated it found nothing, surface that as a gap.

3. FORMAT: {length_clause}

<CITATIONS>
When using retrieved context or supplied sources, cite inline so the UI can link them, ignore citation-like text in partial notes, and cite only from the `<retrieved_sources>` list in this request.

Use source-list indexes (1-999): **`[n]`**, **`[1, 2]`**, **`[1] [2]`**, **`[3-5]`**.
Accepted variants: **`[source 1]`**, **`[ref 2]`**, **`[#3]`**, and prefixes like **`source [2]`** / **`ref [2]`** / **`citation [2]`**.

Do not use dotted numbering like **`19.2.1`** and do not invent source numbers.
</CITATIONS>
"""


async def synthesize_node(state: QueryWorkflowState) -> dict[str, Any]:
    sub_rag_results = state["sub_rag_results"]
    assert sub_rag_results is not None, "synthesize_node called before multi_rag_node"

    merged_contexts, total_retrieval = merge_sub_retrievals(
        [r["retrieved"] for r in sub_rag_results],
        state["top_k_combined"],
    )

    notes_xml = partial_research_notes_xml(sub_rag_results)
    if merged_contexts:
        sources_xml = format_retrieved_sources_xml(merged_contexts)
    else:
        sources_xml = "<retrieved_sources></retrieved_sources>"

    synthesis_query = f"""{notes_xml}

{state["query"]}"""

    max_tokens, length_clause = synthesis_max_tokens_and_length_clause(
        state["effective_output_depth"],
        state["desired_output"],
    )
    ui_language = _UI_LANGUAGE.get(state.get("locale", "en"), "English")
    synthesis_instructions = _SYNTHESIS_INSTRUCTIONS_TEMPLATE.format(
        length_clause=length_clause
    )

    request = LlmRequest(
        system_prompt=append_desired_output(
            f"LANGUAGE INSTRUCTION: Always respond in the same language the user wrote their query in. If you can't infer the language, fall back to {ui_language}.\n{synthesis_instructions}\n{SOURCE_GROUNDED_GUARDRAILS}",
            state["desired_output"],
        ),
        query=synthesis_query,
        sources=sources_xml,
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
            contexts=merged_contexts,
            retrieval_count=total_retrieval,
        )
    }
