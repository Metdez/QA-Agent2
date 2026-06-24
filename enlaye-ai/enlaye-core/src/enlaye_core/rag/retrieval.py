import logging
from uuid import UUID

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from enlaye_core.db.models import Provenance, Subchunk
from enlaye_core.lib.timed import timed

logger = logging.getLogger()
logger.setLevel(logging.INFO)


class SubchunkData(BaseModel):
    """Lightweight subchunk representation for output."""

    file_id: UUID
    run_id: int
    index: int
    content: str
    section_index: int
    headings: list[str]
    provenance: list[Provenance]

    model_config = {"from_attributes": True}


class RetrievalResult(BaseModel):
    """Result from retrieval containing matched subchunk and its cosine distance."""

    matched_subchunk: SubchunkData
    distance: float
    file_id: UUID

    model_config = {"from_attributes": True}


@timed
async def search_pgvector_index(
    query_vector: list[float],
    session: AsyncSession,
    file_ids: list[UUID],
    k: int = 50,
) -> list[RetrievalResult]:
    """Search PostgreSQL vector index across all given files in a single query.

    Performs one combined vector similarity search and deduplicates by
    (file_id, section_index) keeping the closest match per section.

    Args:
        query_vector: The embedded query vector
        session: SQLAlchemy async database session
        file_ids: UUIDs of the files to search
        k: Maximum number of results to return

    Returns:
        List of RetrievalResult objects ordered by cosine distance
    """
    extra_k = int(k * 1.5)

    distance_expr = Subchunk.embedding.cosine_distance(query_vector).label("distance")
    stmt = (
        select(Subchunk, distance_expr)
        .where(Subchunk.file_id.in_(file_ids))
        .where(Subchunk.embedding.isnot(None))
        .order_by(distance_expr)
        .limit(extra_k)
    )

    rows = (await session.execute(stmt)).all()

    seen: set[tuple[UUID, int]] = set()
    results: list[RetrievalResult] = []
    for subchunk, distance in rows:
        key = (subchunk.file_id, subchunk.section_index)
        if key in seen:
            continue
        seen.add(key)
        results.append(
            RetrievalResult(
                matched_subchunk=SubchunkData.model_validate(subchunk),
                distance=float(distance),
                file_id=subchunk.file_id,
            )
        )
        if len(results) >= k:
            break

    return results
