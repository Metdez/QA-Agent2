"""Database operations for file processing runs."""

from uuid import UUID

from sqlalchemy import func, insert, select
from sqlalchemy.orm import Session

from .models import File


def create_next_processing_run(
    session: Session,
    file_id: UUID,
    pipeline_version: str,
) -> int:
    """Create a new File record with the next run_id in a single database call.

    Uses a subquery to calculate the next run_id as COALESCE(MAX(run_id), -1) + 1,
    combined with PostgreSQL's RETURNING clause. This ensures the INSERT and
    run_id retrieval happen in a single database round-trip.

    Args:
        session: SQLAlchemy database session
        file_id: UUID of the file
        pipeline_version: Version string of the pipeline (e.g., "v1.0", "docling-2.0")

    Returns:
        Tuple of (file_id, run_id) for the newly created processing run

    Raises:
        IntegrityError: If there's a database constraint violation
    """
    # Subquery to calculate next run_id: COALESCE(MAX(run_id), -1) + 1
    next_run_subquery = (
        select(func.coalesce(func.max(File.run_id), -1) + 1)
        .where(File.file_id == file_id)
        .scalar_subquery()
    )

    # Insert using the subquery result and return the inserted row
    stmt = (
        insert(File)
        .values(
            file_id=file_id,
            run_id=next_run_subquery,
            pipeline_version=pipeline_version,
        )
        .returning(File.run_id)
    )

    result = session.execute(stmt)
    next_run_id: int = result.scalar()  # type: ignore[assignment]
    session.flush()

    return next_run_id
