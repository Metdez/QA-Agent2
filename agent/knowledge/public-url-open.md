---
name: public-url-open
description: The public URL has no auth gate by explicit decision; the auth seam exists
type: decision
updated: 2026-06-24
---

Accepted risk: the deployed public URL is **open** — no auth — by explicit decision.
`POST /run` spends the OpenRouter key and (despite the best-effort SSRF host-block in
`net_guard`) is a known exposure. The auth **seam** is wired: `org_id` flows everywhere
and `auth.current_org()` returns a fixed `DEFAULT_ORG_ID`. Turning on a real gate later
is a one-function change (cheapest: a shared-secret bearer-token middleware, ~15 lines —
not full login). Tables ship RLS-enabled-no-policy for the eventual multi-tenant move.

Related: [[login-deterministic]]
