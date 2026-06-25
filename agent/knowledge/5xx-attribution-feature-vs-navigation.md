---
name: 5xx-attribution-feature-vs-navigation
description: A 5xx is a product defect ONLY when feature-driven; a 5xx from a raw navigate() to a deep URL (or after the browser left the app) is a navigation artifact, not a Fail
type: decision
updated: 2026-06-25
---

# A 5xx counts only when the FEATURE caused it, not the URL bar

The headline verdict (`report/html.py:_overall_status`) flips to **Fail** if any flow
fails **or any defect is CRITICAL**. That aggregation is correct and stays. The bug we
hit was upstream: the agent was mis-classifying a *navigation-artifact* 500 as CRITICAL.

**What happened (run on Green Line Extension / Project Chat, 2026-06-25):** all 5 chat
flows passed, yet the report said FAIL. During the run the live Steel browser got driven
to `google.com/sorry` (a CAPTCHA from a natural-language search someone typed into the
live viewer). The agent "recovered" by calling `navigate()` straight to the deep
`…/ProjectChat` URL → **HTTP 500**. The feature reached through the app's own nav worked
fine; only the raw deep-link 500'd. The old prompt said *"any ACTIONABLE 5xx is a CRITICAL
defect"* with no attribution, so the agent dutifully filed it and the run went FAIL.

## The rule now (in `prompts.py`)

A 5xx / blank page is a defect **only when it fires from exercising the feature through the
product's own UI** (clicking its controls, following its in-app navigation). A 5xx that
appears after a raw `navigate()` to a hand-built/deep-link URL, or after the browser has
left the app to an unrelated host (search page, CAPTCHA, external site), is a **navigation
artifact** — not feature evidence. The agent must return to the app via the feature URL
from the oriented message (never hand-build a deep link to recover), re-`snapshot`, and let
the verdict follow what the feature does when driven normally.

**Fix is in defect classification, not verdict aggregation.** Don't weaken
"CRITICAL → Fail" — fix *what qualifies as CRITICAL*. Three edits: the crash-detection
Policy bullet, an anti-drift recovery rule, and a parenthetical in the CRITICAL severity
line. No code/test change — prompt text only (no test pins the wording).

Why this matters: the live-view feature lets a human touch the same browser, so the page
can wander off-app mid-run through no fault of the product. Attribution has to be explicit
or those detours read as product crashes.

Related: [[hitl-steering]] (human can drive the live browser), [[auth-state-from-page-truth]]
(verdicts come from live-page truth, not a self-report), [[steel-player-is-live-not-recording]].
