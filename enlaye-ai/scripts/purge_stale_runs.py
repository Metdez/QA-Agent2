#!/usr/bin/env python3
"""One-time script to delete all but the latest run_id per file from the database.

Safe to run multiple times. Deletes in batches to avoid long-held locks.
"""

import argparse
import logging

from sqlalchemy import delete, func, select

from enlaye_core.db import SessionLocal
from enlaye_core.db.models import File, Subchunk

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

BATCH_SIZE = 500


def purge_stale_runs(dry_run: bool = False) -> None:
    session = SessionLocal()
    try:
        latest_run_subquery = (
            select(File.file_id, func.max(File.run_id).label("latest_run_id"))
            .group_by(File.file_id)
            .subquery()
        )
        stale_pairs = session.execute(
            select(File.file_id, File.run_id).join(
                latest_run_subquery,
                (File.file_id == latest_run_subquery.c.file_id)
                & (File.run_id < latest_run_subquery.c.latest_run_id),
            )
        ).all()

        total_file_rows = session.execute(select(func.count()).select_from(File)).scalar_one()
        unique_file_ids = session.execute(
            select(func.count(func.distinct(File.file_id)))
        ).scalar_one()
        total_subchunk_rows = session.execute(
            select(func.count()).select_from(Subchunk)
        ).scalar_one()

        stale_file_rows = len(stale_pairs)
        expected_remaining_file_rows = total_file_rows - stale_file_rows

        logger.info(
            f"file rows: total={total_file_rows}, unique file_ids={unique_file_ids}, "
            f"stale={stale_file_rows}, will remain={expected_remaining_file_rows}"
        )
        logger.info(f"subchunk rows: total={total_subchunk_rows}")

        if not stale_pairs:
            logger.info("No stale runs found — database is already clean.")
            return

        # Sanity check: after deletion, exactly one run per file_id should remain
        if expected_remaining_file_rows != unique_file_ids:
            raise RuntimeError(
                f"Safety check failed: expected {unique_file_ids} file rows after cleanup "
                f"(one per unique file_id) but would have {expected_remaining_file_rows}. Aborting."
            )

        logger.info(f"Found {stale_file_rows} stale (file_id, run_id) pairs to remove.")

        if dry_run:
            logger.info("[dry-run] no changes made.")
            return

        deleted_subchunks = 0
        deleted_files = 0

        for i in range(0, len(stale_pairs), BATCH_SIZE):
            batch = stale_pairs[i : i + BATCH_SIZE]

            for file_id, run_id in batch:
                result = session.execute(
                    delete(Subchunk).where(
                        Subchunk.file_id == file_id, Subchunk.run_id == run_id
                    )
                )
                deleted_subchunks += result.rowcount

            for file_id, run_id in batch:
                result = session.execute(
                    delete(File).where(
                        File.file_id == file_id, File.run_id == run_id
                    )
                )
                deleted_files += result.rowcount

            session.commit()
            logger.info(
                f"Batch {i // BATCH_SIZE + 1}: "
                f"deleted {deleted_subchunks} subchunk rows, {deleted_files} file rows so far"
            )

        logger.info(
            f"Done. Deleted {deleted_subchunks} subchunk rows and {deleted_files} file rows total."
        )

    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print what would be deleted without making any changes.",
    )
    args = parser.parse_args()
    purge_stale_runs(dry_run=args.dry_run)
