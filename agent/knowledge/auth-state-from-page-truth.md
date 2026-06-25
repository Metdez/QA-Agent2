---
name: auth-state-from-page-truth
description: The agent's "authed?" verdict comes from the live page (on_login_page), never from the login routine's self-report string
type: gotcha
updated: 2026-06-25
---

`runner.run_qa` decides whether the agent is authenticated from the **live page** —
`not await on_login_page(session.page)` — NOT from what `complete_login` returns.

**Why (the Enlaye CAGHT/chat incident):** the deterministic pre-login can produce a
**false negative** — it raises mid-redirect (Clerk "execution context destroyed"), or
its `wait_for_selector` times out when the session is already valid and no form ever
mounts. `_login` then returns `"login step errored before testing …"` / `complete_login`
returns a "login failed" string. The old code set `authed = "login complete" in
login_status`, so any false-negative string flipped `authed=False`, and `build_input`
**instructed the agent** to mark every flow Blocked — while the snapshot plainly showed
an authenticated dashboard. The agent obeyed the wrong status over the page it could see.

**Rule:** there are two sources of truth for "am I logged in" — the login routine's
self-report and the rendered page. The page wins. `build_input(..., authed: bool, ...)`
takes the verdict; it does not recompute it from `login_status` (that string is only
interpolated into the Blocked message when we are *genuinely* on a sign-in screen).

Don't reintroduce a `"login complete"` string-match to gate auth. If `complete_login`'s
status wording changes, nothing auth-critical breaks, because the gate is the page.

Related: [[login-deterministic]]
