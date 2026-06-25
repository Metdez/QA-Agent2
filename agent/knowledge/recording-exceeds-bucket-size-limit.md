---
name: recording-exceeds-bucket-size-limit
description: rrweb recording 404s in the report when it exceeds the Supabase bucket file_size_limit — upload 413s silently, player loads with no events
type: gotcha
updated: 2026-06-25
---

# Recording missing from report = the rrweb upload 413'd on the bucket size cap

**Symptom:** the report renders but the session-replay player is empty/absent.
The player markup, `/static/vendor/rrweb-player.{js,css}`, and the report HTML all
load fine (200); only `GET /artifact?...&name=recording.rrweb.json` returns **404**.

**Root cause:** `runner._publish` uploads the recording best-effort
(`save_artifact`, logs a warning and moves on). When the file exceeds the
`qa-artifacts` bucket's `file_size_limit`, Supabase Storage rejects it with
**HTTP 413 "Payload too large"**. The object never lands in the bucket, so
`/artifact` (which serves from the bucket when `use_supabase=True`) 404s, and
`new rrwebPlayer({events: ev})` gets nothing → no player. The `.runs/<id>/
recording.rrweb.json` working copy still exists locally, which makes it look
like the recording "was captured but vanished."

It reads as a regression because the player works when served from the **local
FS store** (`use_supabase` off → recording read straight from `.runs/`). Turn
Supabase on and the bucket cap applies.

**Sizes:** rrweb recordings run ~8 MB/min (16 MB for ~2 min). The bucket was
created at **5 MB**; raised to **50 MB** on 2026-06-25. A per-bucket limit cannot
exceed the project global upload limit (Supabase default 50 MB).

## Fix when it recurs
1. Raise the cap: `client.storage.update_bucket('qa-artifacts',
   {'file_size_limit': <bytes>})` — applies to local + prod (one Supabase
   project), no redeploy.
2. Backfill the already-failed run: re-`save_artifact` the local
   `.runs/<id>/recording.rrweb.json` under the run's org (raising the cap does
   NOT retro-upload).
3. Verify: `curl /artifact?...&name=recording.rrweb.json` → 200.

## Durable follow-up (not built)
50 MB ≈ a 6-min run; longer runs 413 again. The structural fix is to **gzip the
rrweb events** before upload (rrweb JSON compresses ~15×, 16 MB → ~1 MB):
recorder writes gzip, bucket allows `application/gzip`, the embedded player
decompresses via `DecompressionStream('gzip')`. Also worth: when the upload
fails, don't embed a dead player (or show a "recording unavailable" note) — the
current best-effort swallow leaves a valid-looking report pointing at a 404.

Related: [[steel-player-is-live-not-recording]] (the report records via rrweb,
not the Steel live viewer), [[ephemeral-fs]] (`.runs/` is the working copy;
artifacts must survive via Supabase Storage).
