import asyncio

from qa_agent.dispatcher import LocalDispatcher


async def test_enqueue_returns_before_job_finishes():
    disp = LocalDispatcher(max_concurrent=2)
    done = []

    async def slow():
        await asyncio.sleep(0.05)
        done.append(1)

    await disp.enqueue(slow())
    assert done == []          # enqueue returned BEFORE the job finished (fire-and-forget)
    await disp.join()
    assert done == [1]


async def test_local_dispatcher_runs_all_and_caps_concurrency():
    started, peak, active = [], 0, 0
    disp = LocalDispatcher(max_concurrent=2)
    lock = asyncio.Lock()

    async def job(n):
        nonlocal peak, active
        async with lock:
            active += 1
            peak = max(peak, active)
        await asyncio.sleep(0.02)
        async with lock:
            active -= 1
        started.append(n)

    for i in range(5):
        await disp.enqueue(job(i))
    await disp.join()
    assert sorted(started) == [0, 1, 2, 3, 4]
    assert peak <= 2           # semaphore held the line
