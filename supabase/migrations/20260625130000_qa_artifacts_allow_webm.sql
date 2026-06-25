-- Allow run-recording webms in the qa-artifacts bucket.
-- The bucket is created in Studio with a MIME allowlist (png/json/html/text); the report now
-- publishes a video/webm recording, so it must be allowed or save_artifact would be rejected.
-- Idempotent and safe: only appends to an already-restricted bucket (a NULL allowlist already
-- permits everything), and never duplicates the entry.
update storage.buckets
set allowed_mime_types = allowed_mime_types || array['video/webm']
where id = 'qa-artifacts'
  and allowed_mime_types is not null
  and not ('video/webm' = any(allowed_mime_types));
