---
name: report-upload-race
description: report images missing = report.html must upload BEFORE run_finished; /report fallback re-renders without screenshots
type: gotcha
updated: 2026-06-25
---

**Symptom:** screenshots in a finished run's report render as gray text chips
(`<code class="ev">`) instead of images — but only on the Supabase store
(production), and only intermittently. Local dev never reproduces it.

**Cause:** a publish-order race. `run_qa`'s `finally` emits `run_finished`
(which the UI uses to reveal the report link) and *then* uploads artifacts. If
`/report` is fetched before `report.html` lands in the Storage bucket, it falls
back (`server/app.py`) to re-rendering from the structured `rec.report` with an
**empty temp dir** — so `render_html`'s `f.exists()` check fails for every
screenshot and each becomes a text chip. The fallback can never show images: it
has the structured report, not the screenshot bytes. Widened by the large
`recording.rrweb.json` uploading first (alphabetical) and 413-ing on Supabase.

Local store is immune: its `/report` reads the always-current on-disk
`report.html`, so there is no remote-object window. See [[ephemeral-fs]].

**Fix (in place):** two-phase publish around `run_finished` —
`report.html`/`report.json`/screenshots upload BEFORE it; only `events.jsonl`
(must contain the terminal event — see [[supabase-events-replay]]) and the large
lazy-loaded recording upload after. Regression:
`tests/test_runner.py::test_report_html_published_before_run_finished`.

**Trap:** don't "fix" this by hardening the app.py fallback — it structurally
cannot embed images. The fix is upload ordering. And don't move `events.jsonl`
earlier to match: it must stay after `run_finished`.
