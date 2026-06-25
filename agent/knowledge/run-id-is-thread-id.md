---
name: run-id-is-thread-id
description: One run_id is reused as thread_id, queue key, store key, and artifact dir name
type: convention
updated: 2026-06-24
---

`server/app.py` mints **one** `run_id` per `POST /run` and reuses it everywhere:
it is the LangGraph `thread_id`, the live-queue key, the store record key, and the
`.runs/<run_id>/` artifact dir name. So queue key == store key == artifact dir — a
single id threads the whole lifecycle. Don't introduce a separate id for any of these.

Related: [[no-multi-worker]], [[finally-publish-order]]
