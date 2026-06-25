# Design — Domain-Aware Memory

**Date:** 2026-06-25 · **Status:** Approved (design) · **Owner:** Zack

Sub-project **2 of 3** from the "Persistent Memory, Hybrid Testing & User Accounts"
PRD. Depends on sub-project 1 (User Accounts) for org scoping + `require_user`.
Sub-project 3 (Hybrid Execution: Playwright scripts + new-vs-known routing) is **out
of scope here**.

## Goal

The agent remembers what it has tested, per domain. Every run detects its domain and
logs each tested feature to that domain's **feature registry**. Users see a dashboard
of domains → runs + known features. This is the memory + visibility layer; *acting* on
the registry (coded vs agentic execution) is sub-project 3.

## Scope

In: domain detection from the run URL, a per-domain feature registry populated from
each run's `QAReport`, read endpoints, and a domains dashboard in the SPA.

Out: Playwright script generation/storage, new-vs-known *routing* / coded-test
execution (all sub-project 3), manual feature editing, cross-domain analytics.

## Key decisions

- **Domain identity = full hostname.** `urlparse(run.url).netloc`, lowercased, leading
  `www.` stripped (e.g. `app.myapp.com`). Not the registrable domain — subdomains are
  usually distinct apps. Collapsing to eTLD+1 can come later if wanted.
- **Feature identity = flow name, per domain.** A `QAReport.test_cases[].flow` IS a
  feature. Upsert by `(org_id, host, name)`. The agent already names flows ("Login
  flow", "Project creation").
- **One new table only.** The domains *list* is derived by grouping the user's existing
  `runs` rows by hostname — no `runs` schema change. Only `features` is new.
- **No scripts / no routing.** The registry's `status` gives the new/passing/failing
  signal; sub-project 3 adds scripts + the fast-path routing.

## Data model

New table **`features`** (RLS-on / no-policy, like `runs`):

| column | type | notes |
|--------|------|-------|
| `id` | uuid pk | app-generated |
| `org_id` | uuid | tenant (= auth uid); default demo org |
| `host` | text | normalized hostname |
| `name` | text | the flow name |
| `description` | text null | reserved (null for now) |
| `status` | text | `passing` \| `failing` \| `blocked` |
| `first_tested_at` | timestamptz | set on insert |
| `last_run_at` | timestamptz | updated each run |
| `last_run_id` | uuid null | the run that last touched it |
| `run_count` | int | incremented per run |

Unique constraint on `(org_id, host, name)`. Index on `(org_id, host)`.

No change to `runs`. Domain list = `SELECT host-derived, min(created_at), max(created_at),
count(*)` grouped over the org's runs (done in the store; for local store, in Python).

## Architecture & data flow

```
run finishes → runner.py finally → finish_run(report) → upsert_features(org_id, host, run_id, report.test_cases)
                                                              │  per test_case: upsert by (org_id, host, flow)
                                                              ▼
GET /domains            → list_domains(org_id)   → [{host, first_seen, last_run, run_count, feature_count}]
GET /domains/{host}/features → list_features(org_id, host) → registry rows
SPA "Domains" panel (authed) → expand → existing /runs (filtered by host) + features
```

- **Host normalization** — a small pure helper `normalize_host(url) -> str`
  (`browser`-free, in its own module or `runner` util), unit-tested. Empty/garbage URL
  → `""` (skip feature logging).
- **Feature extraction** — in `runner.py`'s `finally`, after the report is parsed and
  `finish_run` persists it: call `store.upsert_features(org_id, host, run_id,
  report.test_cases)`. Status map: `Pass→passing`, `Fail→failing`, `Blocked→blocked`,
  `Skipped→` skipped (not logged). Best-effort — a failure here never breaks the run
  (wrapped, logged), consistent with the existing finally discipline.

## Store interface (extends `RunStore`)

Add to the `RunStore` protocol + both implementations (`LocalRunStore`,
`SupabaseRunStore`):

- `upsert_features(org_id, host, run_id, test_cases) -> None` — upsert each test case.
- `list_domains(org_id) -> list[DomainSummary]` — aggregated from runs (+ feature_count).
- `list_features(org_id, host) -> list[FeatureRecord]`.

New dataclasses in `store/types.py`: `FeatureRecord`, `DomainSummary`. Local store
keeps features in a JSON file per org (mirrors its filesystem pattern); Supabase store
uses the `features` table with an upsert (`on_conflict`).

## Endpoints (`server/app.py`, authed-only via `require_user`)

- `GET /domains` → `{"domains": [DomainSummary...]}`
- `GET /domains/{host}/features` → `{"features": [FeatureRecord...]}`
- `GET /runs?host=<h>` (optional `host` filter added to existing endpoint)

## Frontend (existing SPA, front-end agent)

A **Domains** panel, visible only when authed (sits with the history panel). Lists
domains (host · run_count · last run); expanding a domain shows **Known Features**
(name · status badge · last run) and that domain's runs. Reuses existing styles +
the `authHeaders()` token pattern. No new page; one panel + fetch calls.

## Error handling

- Bad/empty host → skip feature logging (no row), run still completes normally.
- Feature upsert failure → logged, swallowed (never breaks the run).
- `/domains*` endpoints 401 for anonymous (demo) callers (`require_user`).

## Testing

- `normalize_host`: http/https, `www.` strip, path/port stripping, garbage → "".
- Local store: `upsert_features` insert→update (run_count increments, status updates,
  dedup by name), `list_domains` aggregation, `list_features`.
- Endpoint: `/domains` + `/domains/{host}/features` return seeded data when authed, 401
  anonymous.
- Runner: a finished run logs its test cases as features (via the local store).

## Affected modules

| File | Change |
|------|--------|
| `store/types.py` | add `FeatureRecord`, `DomainSummary` |
| `store/base.py` | add 3 methods to `RunStore` protocol |
| `store/local.py` | implement features (per-org JSON file) + domain aggregation |
| `store/supabase_store.py` | implement features (table upsert + queries) |
| `supabase/migrations/` | new migration: `features` table + indexes + RLS |
| `runner.py` | `normalize_host` + upsert features in `finally` |
| `server/app.py` | `GET /domains`, `GET /domains/{host}/features`, `?host=` on `/runs` |
| `server/static/index.html` | Domains panel (authed) |
| `tests/` | host normalization, store features, endpoints, runner integration |

## Out of scope (named)

Playwright script gen/storage, coded-vs-agentic routing, manual feature CRUD, feature
descriptions/auto-summaries, eTLD+1 collapsing, cross-domain analytics — later.
