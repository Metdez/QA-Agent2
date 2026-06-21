"""Reranking module for RAG pipeline using Cohere rerank model."""

import json
import logging
from typing import Any

import numpy as np
from pydantic import BaseModel, Field

from enlaye_core.bedrock import bedrock_runtime_client, get_bedrock_config
from enlaye_core.lib.timed import timed

from .retrieval import RetrievalResult, SubchunkData

logger = logging.getLogger(__name__)


class RerankerConfig(BaseModel):
    """Reranking configuration."""

    top_n: int = Field(
        50,
        ge=1,
        description="Number of top results to request from the reranker model",
    )
    min_n: int = Field(
        10,
        ge=1,
        description="Minimum number of contexts to return, even if below threshold",
    )
    max_n: int = Field(
        20,
        ge=1,
        description="Maximum number of contexts to return",
    )

    def model_post_init(self, __context: Any) -> None:
        if self.min_n > self.max_n:
            raise ValueError("min_n cannot be greater than max_n")
        if self.min_n > self.top_n:
            raise ValueError("min_n cannot be greater than top_n")


class RerankedResult(RetrievalResult):
    """Retrieval result enriched with reranker scores and file name."""

    relevance_score: float
    file_name: str


class RetrievedContext(RerankedResult):
    """Fully enriched context — reranked result with all section subchunks fetched."""

    section_subchunks: list[SubchunkData]


class RerankResult(BaseModel):
    reranked_results: list[RerankedResult] = Field(
        description="Reranked results ordered by relevance (sections not yet fetched)"
    )
    original_count: int = Field(description="Number of input contexts")
    final_count: int = Field(description="Number of output contexts")
    mean_score: float = Field(description="Mean relevance score")
    std_score: float = Field(description="Standard deviation of scores")
    threshold: float = Field(description="Threshold used for filtering")


@timed
def rerank(
    query: str,
    retrieved_results: list[RetrievalResult],
    config: RerankerConfig,
    file_names: dict[str, str] | None = None,
) -> RerankResult:
    """
    Rerank retrieval results by relevance to query.

    Args:
        query: Search query
        retrieved_results: List of RetrievalResult from retrieval step
        config: Reranking configuration
        file_names: Optional mapping of file_id (as string) to file_name

    Returns:
        Reranked contexts with statistics
    """
    if not query.strip():
        raise ValueError("Query cannot be empty")
    if not retrieved_results:
        raise ValueError("Retrieved results cannot be empty")

    if file_names is None:
        file_names = {}

    rerank_spec = get_bedrock_config().cohere_rerank

    runtime = bedrock_runtime_client(rerank_spec.region)

    # Use matched subchunk content as the document for reranking.
    # Full sections are fetched after reranking to avoid unnecessary DB queries.
    documents = [result.matched_subchunk.content for result in retrieved_results]

    body = json.dumps(
        {
            "query": query,
            "documents": documents,
            "top_n": config.top_n,
            "api_version": 2,
        }
    )

    response = runtime.invoke_model(
        modelId=rerank_spec.model_id,
        accept="application/json",
        contentType="application/json",
        body=body,
    )

    results = json.loads(response.get("body").read())
    scores: list[float] = [result["relevance_score"] for result in results["results"]]

    mean_score = float(np.mean(scores))
    std_score = float(np.std(scores))
    threshold = mean_score + std_score

    # Filter by threshold and sort
    sorted_results = [
        (retrieved_results[idx], score) for idx, score in enumerate(scores)
    ]
    sorted_results.sort(key=lambda x: x[1], reverse=True)

    # Count how many results are above threshold
    threshold_index = sum(1 for _, score in sorted_results if score >= threshold)

    # Apply min_n and max_n to the threshold to get the final cut index
    final_cut_index = max(
        config.min_n, min(threshold_index, config.max_n, len(sorted_results))
    )

    # Build RerankedResult objects (section_subchunks fetched later in the pipeline)
    reranked_results: list[RerankedResult] = []
    for retrieval_result, score in sorted_results[:final_cut_index]:
        file_name = file_names.get(str(retrieval_result.file_id), "Unknown")
        reranked_results.append(
            RerankedResult(
                matched_subchunk=retrieval_result.matched_subchunk,
                distance=retrieval_result.distance,
                file_id=retrieval_result.file_id,
                relevance_score=score,
                file_name=file_name,
            )
        )

    logger.info(
        f"Reranked {len(retrieved_results)} -> {len(reranked_results)} contexts "
        f"(mean={mean_score:.3f}, threshold={threshold:.3f})"
    )

    return RerankResult(
        reranked_results=reranked_results,
        original_count=len(retrieved_results),
        final_count=len(reranked_results),
        mean_score=mean_score,
        std_score=std_score,
        threshold=threshold,
    )
