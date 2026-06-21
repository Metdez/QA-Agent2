"""RAG pipeline module for multi-file document retrieval and generation."""

import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass
from uuid import UUID

from pydantic import BaseModel, Field
from sqlalchemy import select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from enlaye_core.db import SessionFactory
from enlaye_core.db.models import Subchunk
from enlaye_core.llm import LlmRequest, ModelChoice, call_llm, call_llm_stream
from enlaye_core.utils import Message

from .embedder import embed_query
from .project_index import search_project_index
from .reranking import RerankedResult, RerankerConfig, RetrievedContext, rerank
from .retrieval import SubchunkData, search_pgvector_index

logger = logging.getLogger(__name__)


class FileInput(BaseModel):
    """Input specifying a file for RAG."""

    file_id: UUID
    file_name: str


class RetrieveAndRerankResult(BaseModel):
    """Result from the retrieval + reranking steps, without generation."""

    contexts: list[RetrievedContext] = Field(
        description="Reranked contexts ordered by relevance"
    )
    retrieval_count: int = Field(
        description="Total raw results retrieved across all files"
    )


class RagPipelineResult(BaseModel):
    """Result from the complete RAG pipeline."""

    response: str = Field(description="Generated response text")
    contexts: list[RetrievedContext] = Field(
        description="Retrieved contexts with relevance scores and file attribution"
    )
    retrieval_count: int = Field(description="Total results retrieved across all files")


_UI_LANGUAGE: dict[str, str] = {
    "en": "English",
    "es": "Spanish",
    "fr": "French",
}


def _build_system_prompt(project: str, locale: str) -> str:
    ui_language = _UI_LANGUAGE.get(locale, locale)
    return f"""You are an AI assistant helping users with questions about the project "{project}".

LANGUAGE INSTRUCTION: Always respond in the same language the user wrote their query in. If you can't infer the language, fall back to {ui_language}.

Your role is to:
1. Analyze the retrieved sources from the document
2. Provide accurate, relevant answers based on the retrieved information
3. Reference specific sections when answering
4. Admit when information is not available in the sources
5. Use the conversation history to maintain context

Guidelines:
- Be concise and clear
- If sources are insufficient, say so explicitly
- Maintain professional tone
- Use the retrieved sources as your primary information source"""


@dataclass
class PromptBuilderParams:
    query: str
    contexts: list[RetrievedContext]
    conversation_history: list[Message] | None = None
    project: str = "Project"
    locale: str = "en"


PromptBuilder = Callable[[PromptBuilderParams], LlmRequest]


def project_chat_prompt_builder(
    params: PromptBuilderParams,
) -> LlmRequest:
    """Transform query and contexts into prompt format for generation.

    Args:
        current_query: The current user query
        reranked_contexts: List of reranked context chunks
        conversation_history: Optional list of previous messages
        project: Project name for system prompt
        locale: Language locale (default: "en")

    Returns:
        LlmRequest ready for generation
    """
    system_prompt = _build_system_prompt(params.project, params.locale)

    # Format retrieved sources
    formatted_sources: list[str] = []
    for idx, context in enumerate(params.contexts, 1):
        # Get section name from matched subchunk headings
        section_name = (
            " > ".join(context.matched_subchunk.headings) or "Unknown Section"
        )

        # Get pages from matched subchunk provenance
        pages = [prov["page"] for prov in context.matched_subchunk.provenance]
        pages_str = ", ".join(str(p) for p in sorted(set(pages)))

        # Use matched subchunk content
        content = context.matched_subchunk.content

        formatted_source = f"""<retrieved source {idx}>
  <section_name>{section_name}</section_name>
  <source_file>{context.file_name}</source_file>
  <pages>{pages_str}</pages>
  <content>{content}</content>
</retrieved source {idx}>"""
        formatted_sources.append(formatted_source)

    retrieved_sources_text = f"""<retrieved_sources>
{chr(10).join(formatted_sources)}
</retrieved_sources>"""

    return LlmRequest(
        system_prompt=system_prompt,
        query=params.query,
        sources=retrieved_sources_text,
        conversation_history=params.conversation_history,
        max_tokens=2048,
        temperature=0.0,
    )


async def enrich_with_sections(
    session: AsyncSession,
    results: list[RerankedResult],
) -> list[RetrievedContext]:
    """Fetch full section subchunks for each reranked result and build RetrievedContext.

    Issues a single batched query for all unique (file_id, run_id, section_index)
    combinations. The matched_subchunk is excluded from section_subchunks to avoid
    duplication.
    """
    if not results:
        return []

    section_keys = list(
        {
            (
                r.matched_subchunk.file_id,
                r.matched_subchunk.run_id,
                r.matched_subchunk.section_index,
            )
            for r in results
        }
    )
    section_query = (
        select(Subchunk)
        .where(
            tuple_(Subchunk.file_id, Subchunk.run_id, Subchunk.section_index).in_(
                section_keys
            )
        )
        .order_by(
            Subchunk.file_id, Subchunk.run_id, Subchunk.section_index, Subchunk.index
        )
    )
    rows = (await session.execute(section_query)).scalars().all()

    sections: dict[tuple[UUID, int, int], list[SubchunkData]] = {}
    for sc in rows:
        sc_data = SubchunkData.model_validate(sc)
        key: tuple[UUID, int, int] = (
            sc_data.file_id,
            sc_data.run_id,
            sc_data.section_index,
        )
        sections.setdefault(key, []).append(sc_data)

    contexts = []
    for r in results:
        key = (
            r.matched_subchunk.file_id,
            r.matched_subchunk.run_id,
            r.matched_subchunk.section_index,
        )
        section_subchunks = [
            sc for sc in sections[key] if sc.index != r.matched_subchunk.index
        ]
        contexts.append(
            RetrievedContext(**r.model_dump(), section_subchunks=section_subchunks)
        )

    return contexts


async def retrieve_and_rerank(
    query: str,
    files: list[FileInput] | None,
    session_factory: SessionFactory,
    top_k_combined: int = 50,
    reranker_config: RerankerConfig | None = None,
    project_id: UUID | None = None,
) -> RetrieveAndRerankResult:
    """Embed a query, retrieve across all files in a single query, then rerank.

    Call this directly when you need contexts without generation (e.g. to run
    your own custom generation logic).

    Exactly one retrieval mode must be active:
    - Pass ``files`` and leave ``project_id=None`` for per-file pgvector search.
    - Pass ``project_id`` and leave ``files=None`` for project-index search.
    Passing both or neither raises ``ValueError``.

    Args:
        query: User query string
        files: Files to search in. Must be None when project_id is set.
        session_factory: Callable that creates a new DB session
        top_k_combined: Results to retrieve across all files before reranking
        reranker_config: Reranker settings; defaults to top_n=50, min_n=6, max_n=12
        project_id: When set, searches the pre-built project_chunk index.

    Returns:
        RetrieveAndRerankResult with reranked contexts and retrieval stats
    """
    if (project_id is None) == (files is None):
        raise ValueError("Specify exactly one of project_id or files")

    # Step 1: embed query
    embedded_query: list[float] = await asyncio.to_thread(embed_query, query)

    # Step 2: vector search — project index or per-file index
    async with session_factory() as session:
        if project_id is not None:
            logger.info(
                f"retrieve_and_rerank: project_id={project_id}, query_length={len(query)}"
            )
            all_results = await search_project_index(
                embedded_query, project_id, session, k=top_k_combined
            )
            file_id_to_name: dict[str, str] = {}
        else:
            assert files is not None
            logger.info(
                f"retrieve_and_rerank: files={len(files)}, query_length={len(query)}"
            )
            file_id_to_name = {str(f.file_id): f.file_name for f in files}
            all_results = await search_pgvector_index(
                embedded_query, session, [f.file_id for f in files], k=top_k_combined
            )

    retrieval_count = len(all_results)
    logger.info(
        f"retrieve_and_rerank: {retrieval_count} raw results"
    )

    if not all_results:
        logger.warning("retrieve_and_rerank: no results retrieved")
        return RetrieveAndRerankResult(contexts=[], retrieval_count=0)

    # Step 3: rerank on subchunk content only
    config = reranker_config or RerankerConfig(top_n=50, min_n=6, max_n=12)
    rerank_result = await asyncio.to_thread(
        rerank, query, all_results, config, file_id_to_name
    )
    logger.info(
        f"retrieve_and_rerank: reranked to {rerank_result.final_count} contexts "
        f"(mean={rerank_result.mean_score:.3f})"
    )

    # Step 4: deduplicate by section, keeping the highest relevance_score per section.
    # reranked_results is sorted by relevance_score descending, so the first occurrence
    # of any (file_id, section_index) pair is always the top-scoring subchunk.
    seen: set[tuple[UUID, int]] = set()
    top_results: list[RerankedResult] = []
    for r in rerank_result.reranked_results:
        section_key = (r.file_id, r.matched_subchunk.section_index)
        if section_key not in seen:
            seen.add(section_key)
            top_results.append(r)

    # Step 5: fetch full sections and build RetrievedContext for surviving results
    async with session_factory() as session:
        contexts = await enrich_with_sections(session, top_results)

    return RetrieveAndRerankResult(
        contexts=contexts,
        retrieval_count=retrieval_count,
    )


async def run_rag_pipeline(
    query: str,
    files: list[FileInput] | None,
    session_factory: SessionFactory,
    prompt_builder: PromptBuilder = project_chat_prompt_builder,
    conversation_history: list[Message] | None = None,
    top_k_combined: int = 50,
    reranker_config: RerankerConfig | None = None,
    project_name: str = "Project",
    locale: str = "en",
    model: ModelChoice = "sonnet",
    on_token: Callable[[str], None] | None = None,
    project_id: UUID | None = None,
) -> RagPipelineResult:
    """Run the complete multi-file RAG pipeline for a query.

    Retrieves and reranks contexts across all files in a single DB query, then
    generates a response using either a custom prompt builder or the default
    chat prompt.

    Args:
        query: User query string
        files: Files to search in
        session_factory: Callable that creates a new DB session
        prompt_builder: Optional callable (query, contexts) → LlmRequest.
            When provided, replaces the default chat prompt.
        conversation_history: Previous messages (used by the default prompt only)
        top_k_combined: Results to retrieve across all files before reranking
        reranker_config: Reranker settings
        project_name: Project name for the default system prompt
        locale: Language locale for the default prompt
        model: LLM to use for generation
        on_token: If set, generation streams tokens through this callback (typically
            from a worker thread; use ``loop.call_soon_threadsafe`` for async queues).

    Returns:
        RagPipelineResult with response, contexts, and retrieval stats
    """
    logger.info(f"run_rag_pipeline: query={query[:80]!r}, files={len(files) if files else 'project_index'}")

    retrieved = await retrieve_and_rerank(
        query=query,
        files=files,
        session_factory=session_factory,
        top_k_combined=top_k_combined,
        reranker_config=reranker_config,
        project_id=project_id,
    )

    if not retrieved.contexts:
        return RagPipelineResult(
            response="I couldn't find any relevant information in the provided documents.",
            contexts=[],
            retrieval_count=0,
        )

    prompt_request = prompt_builder(
        PromptBuilderParams(
            query=query,
            contexts=retrieved.contexts,
            conversation_history=conversation_history,
            project=project_name,
            locale=locale,
        )
    )

    logger.info("run_rag_pipeline: generating response...")
    if on_token is None:
        response = await asyncio.to_thread(call_llm, prompt_request, model)
    else:
        emit_token = on_token

        def _generate_stream() -> str:
            parts: list[str] = []
            for token in call_llm_stream(prompt_request, model):
                parts.append(token)
                emit_token(token)
            return "".join(parts)

        response = await asyncio.to_thread(_generate_stream)
    logger.info("run_rag_pipeline: done")

    return RagPipelineResult(
        response=response,
        contexts=retrieved.contexts,
        retrieval_count=retrieved.retrieval_count,
    )
