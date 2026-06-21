"""Per-project vector index: sync and search functions."""

import itertools
import logging
from uuid import UUID

_BATCH_SIZE = 200  # keep IN-clause depth well under Postgres stack limits

from sqlalchemy import delete, func, select, text, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from enlaye_core.db.models import ProjectChunk, ProjectFileMembership, Subchunk
from enlaye_core.lib.timed import timed

from .retrieval import RetrievalResult, SubchunkData

logger = logging.getLogger(__name__)


async def _ensure_partition_table(project_id: UUID, session: AsyncSession) -> None:
    """Create the per-project partition of project_chunk if it doesn't exist."""
    part = f"project_chunk_{project_id.hex}"
    await session.execute(
        text(
            f"CREATE TABLE IF NOT EXISTS {part} "
            f"PARTITION OF project_chunk FOR VALUES IN ('{project_id}')"
        )
    )


async def _ensure_partition_index(project_id: UUID, session: AsyncSession) -> None:
    """Create the HNSW index on the per-project partition if it doesn't exist.

    Called after rows are inserted so the index is built over the full dataset
    rather than updated incrementally per row.
    """
    part = f"project_chunk_{project_id.hex}"
    await session.execute(
        text(
            f"CREATE INDEX IF NOT EXISTS ix_{part}_embedding "
            f"ON {part} USING hnsw (embedding vector_cosine_ops) "
            f"WITH (m = 16, ef_construction = 64)"
        )
    )


async def _get_latest_run_ids(
    file_ids: list[UUID], session: AsyncSession
) -> dict[UUID, int]:
    result: dict[UUID, int] = {}
    for batch in itertools.batched(file_ids, _BATCH_SIZE):
        stmt = (
            select(Subchunk.file_id, func.max(Subchunk.run_id).label("run_id"))
            .where(Subchunk.file_id.in_(batch))
            .group_by(Subchunk.file_id)
        )
        rows = (await session.execute(stmt)).all()
        result.update({row.file_id: row.run_id for row in rows})
    return result


async def _copy_chunks(
    project_id: UUID,
    file_run_map: dict[UUID, int],
    session: AsyncSession,
) -> int:
    """Copy subchunks with embeddings from subchunk into project_chunk."""
    if not file_run_map:
        return 0

    total = 0
    for batch in itertools.batched(file_run_map.items(), _BATCH_SIZE):
        stmt = (
            select(Subchunk)
            .where(tuple_(Subchunk.file_id, Subchunk.run_id).in_(batch))
            .where(Subchunk.embedding.isnot(None))
        )
        rows = (await session.execute(stmt)).scalars().all()
        for sc in rows:
            session.add(
                ProjectChunk(
                    project_id=project_id,
                    file_id=sc.file_id,
                    chunk_index=sc.index,
                    run_id=sc.run_id,
                    section_index=sc.section_index,
                    content=sc.content,
                    headings=sc.headings,
                    provenance=sc.provenance,
                    embedding=sc.embedding,
                )
            )
        total += len(rows)
        await session.flush()
    return total


async def sync_project_chunks(
    project_id: UUID,
    file_ids: list[UUID],
    session: AsyncSession,
) -> dict:
    """Sync project_chunk and project_file_membership for a project.

    Diffs the provided file_ids against the current membership, removes
    files no longer in the project, inserts new files, and refreshes
    chunks for files whose run_id has advanced since the last sync.

    Caller is responsible for committing the session.
    """
    current_rows = (
        await session.execute(
            select(ProjectFileMembership.file_id).where(
                ProjectFileMembership.project_id == project_id
            )
        )
    ).scalars().all()

    current = set(current_rows)
    new = set(file_ids)

    to_remove = current - new
    to_add = new - current
    to_check = current & new

    logger.info(
        "sync_project_chunks: project=%s add=%d remove=%d check=%d",
        project_id,
        len(to_add),
        len(to_remove),
        len(to_check),
    )

    if new:
        await _ensure_partition_table(project_id, session)

    # Remove files no longer in project
    for batch in itertools.batched(to_remove, _BATCH_SIZE):
        await session.execute(
            delete(ProjectChunk).where(
                ProjectChunk.project_id == project_id,
                ProjectChunk.file_id.in_(batch),
            )
        )
        await session.execute(
            delete(ProjectFileMembership).where(
                ProjectFileMembership.project_id == project_id,
                ProjectFileMembership.file_id.in_(batch),
            )
        )

    # Get latest run_ids from subchunk for all relevant files
    all_relevant = to_add | to_check
    latest_runs: dict[UUID, int] = {}
    if all_relevant:
        latest_runs = await _get_latest_run_ids(list(all_relevant), session)

    # Add new files
    added_chunks = 0
    if to_add:
        for batch in itertools.batched(to_add, _BATCH_SIZE):
            for file_id in batch:
                session.add(ProjectFileMembership(project_id=project_id, file_id=file_id))
            await session.flush()
        add_runs = {fid: latest_runs[fid] for fid in to_add if fid in latest_runs}
        added_chunks = await _copy_chunks(project_id, add_runs, session)

    # Refresh files whose run_id has advanced
    refreshed_chunks = 0
    stale: set[UUID] = set()
    if to_check:
        existing_run_rows = []
        for batch in itertools.batched(to_check, _BATCH_SIZE):
            rows = (
                await session.execute(
                    select(
                        ProjectChunk.file_id,
                        func.max(ProjectChunk.run_id).label("run_id"),
                    )
                    .where(
                        ProjectChunk.project_id == project_id,
                        ProjectChunk.file_id.in_(batch),
                    )
                    .group_by(ProjectChunk.file_id)
                )
            ).all()
            existing_run_rows.extend(rows)
        existing_runs = {row.file_id: row.run_id for row in existing_run_rows}

        stale = {
            fid
            for fid in to_check
            if fid in latest_runs and existing_runs.get(fid) != latest_runs[fid]
        }

        if stale:
            for batch in itertools.batched(stale, _BATCH_SIZE):
                await session.execute(
                    delete(ProjectChunk).where(
                        ProjectChunk.project_id == project_id,
                        ProjectChunk.file_id.in_(batch),
                    )
                )
            refresh_runs = {fid: latest_runs[fid] for fid in stale}
            refreshed_chunks = await _copy_chunks(project_id, refresh_runs, session)

    if new:
        await _ensure_partition_index(project_id, session)

    stats = {
        "removed_files": len(to_remove),
        "added_files": len(to_add),
        "refreshed_files": len(stale),
        "added_chunks": added_chunks,
        "refreshed_chunks": refreshed_chunks,
    }
    logger.info("sync_project_chunks: done stats=%s", stats)
    return stats


@timed
async def search_project_index(
    query_vector: list[float],
    project_id: UUID,
    session: AsyncSession,
    k: int = 50,
) -> list[RetrievalResult]:
    """Vector search against project_chunk for a single project.

    Mirrors search_pgvector_index but queries project_chunk instead of
    subchunk, avoiding a per-file-id IN clause at query time.
    """
    extra_k = int(k * 1.5)

    distance_expr = ProjectChunk.embedding.cosine_distance(query_vector).label("distance")
    stmt = (
        select(ProjectChunk, distance_expr)
        .where(ProjectChunk.project_id == project_id)
        .where(ProjectChunk.embedding.isnot(None))
        .order_by(distance_expr)
        .limit(extra_k)
    )
    rows = (await session.execute(stmt)).all()

    seen: set[tuple[UUID, int]] = set()
    results: list[RetrievalResult] = []
    for chunk, distance in rows:
        key = (chunk.file_id, chunk.section_index)
        if key in seen:
            continue
        seen.add(key)
        results.append(
            RetrievalResult(
                matched_subchunk=SubchunkData(
                    file_id=chunk.file_id,
                    run_id=chunk.run_id,
                    index=chunk.chunk_index,
                    content=chunk.content,
                    section_index=chunk.section_index,
                    headings=chunk.headings,
                    provenance=chunk.provenance,
                ),
                distance=float(distance),
                file_id=chunk.file_id,
            )
        )
        if len(results) >= k:
            break

    return results
