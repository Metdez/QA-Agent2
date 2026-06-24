#!/usr/bin/env python
"""Sync the per-project vector index from a JSON mapping file.

Usage:
    uv run python scripts/sync_project_index.py mapping.json

JSON format:
    {
        "project_id": "<uuid>",
        "file_ids": ["<uuid1>", "<uuid2>", ...]
    }

Or a list of projects:
    [
        {"project_id": "<uuid>", "file_ids": ["<uuid>", ...]},
        ...
    ]
"""

import asyncio
import json
import sys
from uuid import UUID

from enlaye_core.db import AsyncSessionLocal
from enlaye_core.rag.project_index import sync_project_chunks


async def sync_one(project_id: UUID, file_ids: list[UUID]) -> None:
    async with AsyncSessionLocal() as session:
        stats = await sync_project_chunks(project_id, file_ids, session)
        await session.commit()
    print(f"project={project_id} {stats}")


async def main(path: str) -> None:
    with open(path) as f:
        data = json.load(f)

    entries = data if isinstance(data, list) else [data]

    for entry in entries:
        project_id = UUID(entry["project_id"])
        file_ids = [UUID(fid) for fid in entry["file_ids"]]
        print(f"Syncing project {project_id} ({len(file_ids)} files)...")
        await sync_one(project_id, file_ids)

    print("Done.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    asyncio.run(main(sys.argv[1]))
