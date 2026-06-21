import asyncio
import logging
from typing import Any

from enlaye_core.db import SessionFactory
from enlaye_core.llm import call_llm
from enlaye_core.rag import FileInput, RerankerConfig, run_rag_pipeline
from prompts import (
    build_company_analysis_prompt,
    build_company_synthesis_prompt,
    build_main_analysis_prompt,
    build_main_synthesis_prompt,
)

logger = logging.getLogger(__name__)

_RERANKER_CFG = RerankerConfig(top_n=15, min_n=6, max_n=12)


async def run_all(
    rows: list[dict[str, Any]],
    selected_files: list[FileInput],
    session_factory: SessionFactory,
    language: str,
    is_advanced: bool,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:

    async def process_row(row: dict[str, Any], row_index: int) -> dict[str, Any]:
        search_query = row["searchQuery"] if is_advanced else row["analysisQuestions"]
        analysis_question = (
            row["aiAnalysisQuestion"] if is_advanced else row["analysisQuestions"]
        )
        display_question = (
            row["displayQuestion"] if is_advanced else row["analysisQuestions"]
        )

        result = await run_rag_pipeline(
            query=search_query,
            files=selected_files,
            session_factory=session_factory,
            prompt_builder=lambda params: build_main_analysis_prompt(
                row["riskTopic"], analysis_question, params.contexts, language
            ),
            reranker_config=_RERANKER_CFG,
            top_k_combined=50,
            locale=language,
        )

        contexts = result.contexts

        company_analysis = "No company position provided."
        if row.get("companyPosition", "").strip():
            request = build_company_analysis_prompt(
                row["riskTopic"], row["companyPosition"], contexts, language
            )
            company_analysis = (
                await asyncio.to_thread(call_llm, request, "sonnet")
            ) or "No company analysis generated"

        logger.info(f"Row {row_index}: {row['riskTopic']!r}")
        return {
            "rowIndex": row_index,
            "query": display_question,
            "topic": row["riskTopic"],
            "companyPosition": row.get("companyPosition", ""),
            "mainAnalysis": result.response,
            "companyAnalysis": company_analysis,
            "contexts": contexts,
        }

    logger.info(f"Running {len(rows)} RAG pipelines in parallel...")
    all_responses = list(
        await asyncio.gather(*[process_row(row, i) for i, row in enumerate(rows)])
    )
    logger.info(f"All {len(rows)} rows complete.")

    topic_responses: dict[str, list[dict[str, Any]]] = {}
    for r in all_responses:
        topic_responses.setdefault(r["topic"], []).append(r)

    async def synthesize_topic(
        topic: str, responses: list[dict[str, Any]]
    ) -> dict[str, Any]:
        main_request = build_main_synthesis_prompt(
            topic, [r["mainAnalysis"] for r in responses], language
        )
        main_synthesis = (
            await asyncio.to_thread(call_llm, main_request, "sonnet")
        ) or ""

        company_synthesis = ""
        company_analyses = [
            r["companyAnalysis"]
            for r in responses
            if r.get("companyPosition", "").strip()
        ]
        if company_analyses:
            company_request = build_company_synthesis_prompt(
                topic, company_analyses, language
            )
            company_synthesis = (
                await asyncio.to_thread(call_llm, company_request, "sonnet")
            ) or ""

        # Deduplicate contexts across all rows for this topic
        all_used_contexts: dict[str, Any] = {}
        for r in responses:
            for ctx in r["contexts"]:
                pages = [p["page"] for p in ctx.matched_subchunk.provenance]
                headings = " > ".join(ctx.matched_subchunk.headings) or "Unknown"
                key = f"{ctx.file_name}-{headings}-{','.join(map(str, sorted(pages)))}"
                all_used_contexts[key] = ctx

        used_files = {ctx.file_name for ctx in all_used_contexts.values()}
        unused_files = [
            f.file_name for f in selected_files if f.file_name not in used_files
        ]

        logger.info(f"Synthesis complete: {topic!r}")
        return {
            "topic": topic,
            "mainSynthesis": main_synthesis,
            "companySynthesis": company_synthesis,
            "usedContexts": [
                ctx.model_dump(mode="json") for ctx in all_used_contexts.values()
            ],
            "unusedFiles": unused_files,
            "rowIndices": [f"row_{r['rowIndex']}" for r in responses],
            "individualResponses": [
                {
                    "query": r["query"],
                    "mainAnalysis": r["mainAnalysis"],
                    "companyAnalysis": r["companyAnalysis"],
                    "companyPosition": r["companyPosition"],
                    "contexts": [ctx.model_dump(mode="json") for ctx in r["contexts"]],
                }
                for r in responses
            ],
        }

    logger.info(f"Running {len(topic_responses)} topic syntheses in parallel...")
    topic_syntheses = list(
        await asyncio.gather(
            *[
                synthesize_topic(topic, responses)
                for topic, responses in topic_responses.items()
            ]
        )
    )

    return all_responses, topic_syntheses
