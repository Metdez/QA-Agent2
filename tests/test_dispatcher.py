import asyncio

from qa_agent.dispatcher import LocalDispatcher


async def test_local_dispatcher_runs_coro_and_caps_concurrency():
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

    await asyncio.gather(*(disp.enqueue(job(i)) for i in range(5)))
    assert sorted(started) == [0, 1, 2, 3, 4]
    assert peak <= 2  # semaphore held the line
