---
name: finally-publish-order
description: run_qa persists in finally; emits run_finished BEFORE publishing events.jsonl
type: lesson
updated: 2026-06-24
---

`runner.run_qa()` does its persistence in a `finally`: write the run record
(`finish_run` with status + parsed report), then publish each evidence file
(`.png/.json/.html/.jsonl`, excluding the store's own `run.json`) via
`store.save_artifact`. Order matters — it emits `run_finished` **before** publishing
events.jsonl, for Supabase replay parity (a client that closes on `run_finished`
must not race the upload). Also emit any `error` event *before* `run_finished`, or
the client closes first and the error is hidden (see git history: that was a real bug).

Related: [[supabase-events-replay]], [[run-id-is-thread-id]], [[ephemeral-fs]]
