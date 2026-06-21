# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Git workflow

- **Never push to `dev` or `main`** unless explicitly asked.
- Branch flow: `main` ← `dev` ← feature branches, all via PRs (squash merge into `dev`, then `dev` → `main`).
- Create a feature branch off `dev` for any code change; push and open a PR when asked.

## Repository structure

Python monorepo managed with **uv workspaces** (Python ≥ 3.13). Four packages:

- **`enlaye-core`** — shared library: DB models, LLM clients, RAG pipeline, embeddings, reranking
- **`enlaye-api`** — FastAPI service with Clerk auth; exposes `/rag` and `/chat` routers; deployed as AWS Lambda
- **`enlaye-document-processing`** — CLI service that downloads docs from S3, parses with Docling/Tesseract, chunks, embeds, and saves to Postgres; deployed as AWS Batch
- **`enlaye-automations`** — async batch jobs (project risk analysis); reads job config from S3, runs parallel RAG pipelines, writes results back to S3/DynamoDB; deployed as AWS Batch

## Common commands

```bash
# Run a specific service
uv run --package enlaye-api python main.py
uv run --package enlaye-document-processing python main.py <file_id> <content_type>

# Type-check a package — must cd into the package directory first
cd enlaye-core && uv run pyrefly check
cd enlaye-api && uv run pyrefly check

# Database migrations — always run from enlaye-core/
cd enlaye-core && uv run alembic upgrade head
# Always generate migrations with --autogenerate; never write them by hand.
# After generating, review the file and add any missing imports (e.g. `from alembic import op`).
cd enlaye-core && uv run alembic revision --autogenerate -m "description"
```

## Architecture — enlaye-core RAG pipeline

The RAG pipeline lives in `enlaye-core/src/enlaye_core/rag/`:

1. **`embedder.py`** — `embed_query()` via Cohere on Bedrock
2. **`retrieval.py`** — `search_pgvector_index()`: single SQL query across all file IDs, joins to `max(run_id)` per file, cosine distance search, deduplicates by `(file_id, section_index)`
3. **`reranking.py`** — `rerank()` via Cohere reranker on Bedrock; adaptive top-n based on score distribution
4. **`pipeline.py`** — `retrieve_and_rerank()` and `run_rag_pipeline()`: orchestrate embed → retrieve → rerank → enrich sections → generate

**DB models** (`enlaye-core/src/enlaye_core/db/models.py`):

- `File(file_id, run_id, pipeline_version, created_at)` — composite PK `(file_id, run_id)`
- `Subchunk(file_id, run_id, index, section_index, content, headings, provenance, embedding)` — FK to File; `embedding` is `pgvector(1536)`

Each reprocessing creates a new `run_id`; stale runs are deleted within the same transaction in `save_document_with_subchunks`.

## Architecture — enlaye-api chat workflow

`enlaye-api/chat/` implements a **LangGraph** agentic workflow:

```
classify_query → purify_query → multi_rag_node → synthesize_node
             ↘ generate_chat_node (direct/conversational queries)
```

- **`multi_rag_node`**: decomposes query into sub-queries, runs `retrieve_and_rerank` for each in parallel, generates per-sub-query drafts with Haiku
- **`synthesize_node`**: combines drafts into a final response using the configured model
- State type: `QueryWorkflowState` in `chat/state.py`

## Infrastructure

- **LLM / embeddings / reranking**: AWS Bedrock (Claude Sonnet, Haiku, Cohere embed + rerank) — configured via `BedrockSettings` in `enlaye-core/src/enlaye_core/lib/config.py`
- **Auth**: Clerk (`CLERK_JWKS_URL` required in enlaye-api)
- **CI**: `pyrefly check` per package on PRs (`.github/workflows/ci.yml`)
- **CD**: push to `dev` → deploys to `ppd`; push to `main` → deploys `prd-us`, `prd-eu`, `prd-ca`

## Metrics

LLM usage is tracked via **PostHog** (`$ai_generation` events). Core plumbing lives in `enlaye-core/src/enlaye_core/analytics/posthog.py`; API wiring in `enlaye-api/metrics.py`. Requires `POSTHOG_KEY` in the environment (no-op when unset).

### How it works

- A `metrics_filter` context var carries `org`, `feature`, and `trace_id` for the current request/job.
- All Bedrock calls through `enlaye_core.llm.invoke_model` / `invoke_model_stream` automatically emit token/latency metrics — no extra instrumentation needed at call sites.
- Expensive functions can use `@timed` (`enlaye_core/lib/timed.py`) to log execution duration.

### Adding metrics to new features

**API endpoints that invoke LLMs** (follow `/chat`, `/rag`, `/fieldapps`):

1. Add `metrics: Metrics` to the request body (`Metrics` only needs `org_name`; the frontend passes it).
2. Call `add_as_llm_metric(input.metrics)` at the start of the handler.
3. The global `llm_metrics` dependency on `app.py` already sets `feature` from the URL path and assigns a `trace_id` — no router-level changes needed.

**Batch / CLI jobs** (follow `enlaye-automations`):

```python
from enlaye_core.analytics.posthog import job_metrics

with job_metrics(org_name=org_name, feature="my-feature"):
    ...
```

Read `org_name` from the job manifest when the web app provides it (see `project-risk-analysis.py`).

**New LLM call sites**: route through `invoke_model` / `invoke_model_stream` in `enlaye-core` — do not call Bedrock directly.

**Non-LLM expensive operations**: add `@timed` on the top-level entry function if duration visibility would help debugging.

## Coding style

Prefer **functional over object-oriented** programming.
