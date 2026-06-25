---
name: ephemeral-fs
description: Railway filesystem is ephemeral — .runs/ is wiped on every redeploy
type: gotcha
updated: 2026-06-24
---

On Railway the filesystem is **ephemeral**: `.runs/` is wiped on redeploy and runs
cannot resume across a redeploy. Run *records* and *artifacts* survive only because
they persist to Supabase (Postgres `runs`/`org_context` + private Storage bucket
`qa-artifacts`) when `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are set; otherwise
the app falls back to the local filesystem store. On boot, lifespan `sweep_orphans()`
marks deploy-interrupted `running` rows as `error`.

Related: [[supabase-events-replay]], [[finally-publish-order]]
