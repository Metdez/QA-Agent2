---
name: tools-survive-closed-page
description: page-touching browser tools must return a graceful "session ended" string on a closed page, never raise — an unguarded page call aborts the whole run and saves an empty report
type: gotcha
updated: 2026-06-25
---

# Browser tools must survive a mid-run closed page

A remote browser (Steel cloud) session can drop mid-run — idle/session timeout,
or the app navigating in a way that tears down the page. Playwright then raises
`Target page, context or browser has been closed` on the **next** page call.

If a tool lets that exception escape, it propagates out of the graph → into
`run_qa`'s `except` → the run aborts before the agent takes its closing turn.
Because `response_format=QAReport` makes the model emit the report only as its
**final** message, `last_message` is then an empty skeleton and the saved
`report.json` is all-zeros (the "report is just empty" bug). This was masked
pre-Steel because a local browser rarely closes mid-run.

**Rule:** every page-touching tool wraps its page calls and, on a closed-page
error (`_is_closed_page`), returns `_SESSION_ENDED` — a string telling the agent
to finalize its QAReport from what it already observed — instead of raising.
Guarded tools: `snapshot`, `navigate`, `screenshot`, `wait`, `dismiss_overlay`
(`click`/`type_text`/`read_text`/`press_key` already returned recoverable
strings). Same class as the earlier unguarded-`fill()` crash.

Regression test: `test_snapshot_on_closed_page_is_recoverable_not_fatal`.

Related: [[auth-state-from-page-truth]] (also "trust the live page"),
[[finally-publish-order]] (the `finally` that saves the report).
