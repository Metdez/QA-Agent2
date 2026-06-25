---
name: feature-registry
description: Each run upserts its tested flows into a per-domain feature registry (org_id, host, name); domains are derived from runs, not a table
type: convention
updated: 2026-06-25
---

Domain-Aware Memory (PRD sub-project 2). Each finished run detects its domain via
`normalize_host(url)` (`src/qa_agent/urls.py`) and upserts each `QAReport.test_cases[].flow`
into a **feature registry** keyed `(org_id, host, name)`, status `passing|failing|blocked`
(from the test-case status; `Skipped` not logged). Populated best-effort in `runner.py`'s
`finally` via `_log_features()` — never breaks a run.

Storage: Supabase `features` table (migration `20260625140000_features.sql`) + a per-org
`_features.json` in the local store. **Domains are derived** by grouping the org's `runs`
rows by hostname — NO `runs` schema change; only `features` is new.

Read endpoints (authed-only via `require_user`): `GET /domains`, `GET /domains/{host}/features`,
and a `?host=` filter on `/runs`. SPA: an authed-only Domains dashboard panel.

Store methods on `RunStore` (both backends): `upsert_features(org_id, host, run_id,
test_cases)`, `list_domains(org_id)`, `list_features(org_id, host)`. Types `FeatureRecord`,
`DomainSummary`.

Gotcha: `features.last_run_id` is a `uuid` column → the Supabase store returns it
dash-canonical while the local store keeps the raw `uuid4().hex`. Same id, different string;
not surfaced via the API, so harmless.

Related: [[auth-tenant-model]], [[run-id-is-thread-id]]
