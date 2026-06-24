"""Run-launch seam. LocalDispatcher runs jobs in-process under a concurrency cap.
Later: a QueueDispatcher pushes to Postgres (SELECT ... FOR UPDATE SKIP LOCKED) and
a separate worker pops them. Same enqueue() call site."""
import asyncio
from typing import Awaitable


class LocalDispatcher:
    def __init__(self, max_concurrent: int = 2):
        self._sem = asyncio.Semaphore(max_concurrent)
        self._tasks: set[asyncio.Task] = set()

    async def enqueue(self, coro: Awaitable[None]) -> None:
        async def _guarded():
            async with self._sem:
                await coro
        task = asyncio.create_task(_guarded())
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    async def join(self) -> None:
        """Wait for all outstanding tasks (tests + graceful shutdown)."""
        if self._tasks:
            await asyncio.gather(*self._tasks, return_exceptions=True)
