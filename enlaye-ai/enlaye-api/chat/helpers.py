"""RAG merge, formatting, and synthesis helper functions for the query workflow."""

from uuid import UUID

from enlaye_core.rag.pipeline import (
    RetrieveAndRerankResult,
)
from enlaye_core.rag.reranking import RetrievedContext

from .state import SubRagResult


def context_dedupe_key(ctx: RetrievedContext) -> tuple[UUID, int, int]:
    m = ctx.matched_subchunk
    return (m.file_id, m.run_id, m.index)


def merge_sub_retrievals(
    results: list[RetrieveAndRerankResult],
    max_contexts: int,
) -> tuple[list[RetrievedContext], int]:
    """Merge per-sub retrieval results: dedupe contexts, sort by score, cap, aggregate stats."""
    total_retrieval_count = sum(r.retrieval_count for r in results)
    if not results:
        return [], total_retrieval_count

    best_by_key: dict[tuple[UUID, int, int], RetrievedContext] = {}
    for r in results:
        for ctx in r.contexts:
            key = context_dedupe_key(ctx)
            prev = best_by_key.get(key)
            if prev is None or ctx.relevance_score > prev.relevance_score:
                best_by_key[key] = ctx

    # Keep ordering deterministic for citation indexing across environments.
    # Primary sort is relevance_score descending; ties break on stable chunk identity.
    merged = sorted(
        best_by_key.values(),
        key=lambda c: (
            -c.relevance_score,
            str(c.matched_subchunk.file_id),
            c.matched_subchunk.run_id,
            c.matched_subchunk.index,
        ),
    )[:max_contexts]

    return merged, total_retrieval_count


def format_retrieved_sources_xml(contexts: list[RetrievedContext]) -> str:
    """Match project_chat_prompt_builder source formatting (including outer tag)."""
    formatted_sources: list[str] = []
    for idx, context in enumerate(contexts, 1):
        section_name = (
            " > ".join(context.matched_subchunk.headings) or "Unknown Section"
        )
        pages = [prov["page"] for prov in context.matched_subchunk.provenance]
        pages_str = ", ".join(str(p) for p in sorted(set(pages)))
        content = context.matched_subchunk.content
        formatted_source = f"""<retrieved source {idx}>
  <section_name>{section_name}</section_name>
  <source_file>{context.file_name}</source_file>
  <pages>{pages_str}</pages>
  <content>{content}</content>
</retrieved source {idx}>"""
        formatted_sources.append(formatted_source)

    return f"""<retrieved_sources>
{chr(10).join(formatted_sources)}
</retrieved_sources>"""


def partial_research_notes_xml(sub_rag_results: list[SubRagResult]) -> str:
    parts: list[str] = []
    for i, item in enumerate(sub_rag_results, 1):
        parts.append(f"<sub_{i}_query>{item['sub_query']}</sub_{i}_query>")
        parts.append(f"<sub_{i}_notes>{item['draft']}</sub_{i}_notes>")
    body = "\n".join(parts)
    return f"<partial_research_notes>\n{body}\n</partial_research_notes>"
