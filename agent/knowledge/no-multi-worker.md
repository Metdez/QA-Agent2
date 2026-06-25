---
name: no-multi-worker
description: Must run Uvicorn with workers=1 — live-run state is in-process
type: decision
updated: 2026-06-24
---

Live-run state lives in an in-process `_QUEUES` dict (read-through SSE tails it).
Multiple Uvicorn workers would each get a **separate** copy, so `/events` would
silently miss runs handled by another worker. **Single worker only** until a
cross-replica pub/sub exists (named in deferred work). A 2nd replica can replay
finished runs from the store but is not live.

Related: [[run-id-is-thread-id]], [[supabase-events-replay]]
