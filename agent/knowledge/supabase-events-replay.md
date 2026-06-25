---
name: supabase-events-replay
description: On Supabase, events.jsonl is uploaded whole at finish; append_event is a no-op
type: gotcha
updated: 2026-06-24
---

`append_event` is a **no-op** on `SupabaseRunStore` — events.jsonl is uploaded as
one whole object at run finish, not appended live. So for finished runs `/events`
replays the stored file; live runs tail the in-memory queue. Read-through is
**OR, not AND** (replay the store *or* tail the queue) to avoid double-delivery.
Don't expect per-event durability on Supabase mid-run.

Related: [[no-multi-worker]], [[finally-publish-order]], [[ephemeral-fs]]
