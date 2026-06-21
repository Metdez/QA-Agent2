# Enlaye AI — Codebase Map (Agent Entry Point)

> **Read this first.** This file orients an AI coding agent across the whole workspace.
> Deep dives live in **[BACKEND-MAP.md](BACKEND-MAP.md)** (Python) and **[FRONTEND-MAP.md](FRONTEND-MAP.md)** (Next.js).
> Each repo also has its own `CLAUDE.md` with coding rules — obey those when editing inside that repo.

---

## What this product is

**Enlaye AI Risk Assistant** — a construction risk-management platform. Users upload project
documents, the system parses + embeds them, and an agentic RAG chat answers questions with
**cited sources**. It also runs batch "risk analysis" automations and lets field workers log
events from a mobile-friendly interface.

## The two repositories

| Repo | Stack | Role |
|------|-------|------|
| **`enlaye-ai/`** | Python 3.13, uv workspace | Backend: RAG engine, document ingestion, batch automations, FastAPI service |
| **`WebAppFrontEnd/`** | Next.js 16 (App Router), React 19, TypeScript | Web app + its own API layer (route handlers), DB of record, auth, file orchestration |

They are **separate git repos** in one workspace folder. There is no single build that spans both.

## Shared infrastructure (the glue)

These are the contracts both sides depend on. Changing one usually requires touching the other.

- **PostgreSQL + `pgvector`** — the document store. Core tables `file` and `subchunk` are written by
  the Python doc-processing pipeline and read by both the Python RAG engine and (indirectly) the frontend.
  - Composite keys: `file` = `(file_id UUID, run_id INT)`; reprocessing bumps `run_id` and deletes stale runs.
  - `subchunk.embedding` = `vector(1536)` (Cohere embed v3 output). **1536 is fixed** across the system.
  - The frontend has its **own** Drizzle-managed Postgres schema (orgs, projects, chat history, documents
    metadata, integrations) — see FRONTEND-MAP. The `File`/`Subchunk` vector tables are the Python side's
    domain; the frontend tracks document *metadata/versioning* and references file IDs.
- **AWS Bedrock** — all LLM + embedding + rerank calls.
  - Generation: **Claude Sonnet** (synthesis/classification) + **Claude Haiku** (cheap per-subquery drafts).
  - Embeddings + reranking: **Cohere** on Bedrock.
  - Vision (document OCR fallback): Claude/Llama VLM on Bedrock.
- **AWS S3** — raw uploaded files, preprocessed PDFs, Docling parse cache, automation job manifests + results.
- **Clerk** — identity + multi-org auth. Frontend route handlers and the FastAPI service both validate Clerk JWTs.
- **PostHog** — LLM usage/latency/token analytics, auto-emitted on every Bedrock call.

## End-to-end data flow

```
                         ┌─────────────────────── WebAppFrontEnd (Next.js) ───────────────────────┐
  User uploads doc ─────▶│ presigned S3 URL → confirm upload → DocumentVersion row (Drizzle/PG)   │
                         └───────────────┬────────────────────────────────────────────────────────┘
                                         │ triggers (AWS Batch job)
                                         ▼
        ┌──────────── enlaye-document-processing (Python, batch) ────────────┐
        │ S3 download → preprocess (LibreOffice/msg→PDF) → Docling parse      │
        │ (Tesseract OCR → Bedrock VLM fallback) → hybrid chunk → Cohere embed│
        │ → write File + Subchunk(+embedding) to Postgres (dedup stale runs)  │
        └──────────────────────────────┬─────────────────────────────────────┘
                                        │ rows now searchable
   User asks question                   ▼
        │            ┌──────────────── enlaye-api (FastAPI) /chat ───────────────┐
        └───────────▶│ classify → purify into sub-queries → multi-RAG (Haiku     │
   (via frontend     │ drafts) → synthesize (Sonnet, streamed) — all retrieval   │
    route handler    │ via enlaye-core: embed → pgvector search → Cohere rerank  │
    proxy/stream)    └──────────────────────────┬─────────────────────────────────┘
                                                 │ NDJSON token stream + cited contexts
                                                 ▼
                         frontend renders answer, stores chat msg + contexts (Drizzle/PG)

   Batch "risk analysis": frontend writes a job manifest to S3 → AWS Batch runs
   enlaye-automations → parallel RAG per row + topic synthesis → results.json to S3
   → webhook back to frontend (/api/webhooks/automation-job-status).
```

## Where things live (quick index)

| I need to… | Look in |
|------------|---------|
| Change RAG retrieval/rerank/LLM dispatch | `enlaye-ai/enlaye-core/` → BACKEND-MAP §RAG |
| Change how documents are parsed/chunked/embedded | `enlaye-ai/enlaye-document-processing/` → BACKEND-MAP §Doc Pipeline |
| Add/modify a chat or RAG API endpoint | `enlaye-ai/enlaye-api/` → BACKEND-MAP §API |
| Change batch risk-analysis logic | `enlaye-ai/enlaye-automations/` → BACKEND-MAP §Automations |
| Add a web page / route | `WebAppFrontEnd/src/app/` → FRONTEND-MAP §Routing |
| Add a frontend API endpoint | `src/app/api/**/route.ts` + `src/modules/` → FRONTEND-MAP §3-Layer API |
| Change DB schema (frontend) | `WebAppFrontEnd/src/db/schema.ts` → FRONTEND-MAP §Database |
| Change DB schema (vector store) | `enlaye-ai/enlaye-core/alembic/` → BACKEND-MAP §Schema |
| Build/modify a UI component | `WebAppFrontEnd/src/components/` → FRONTEND-MAP §Components |

## Cross-cutting invariants (do not break)

1. **Embedding dimension is 1536 everywhere.** Changing it = migration + full re-embed of all docs.
2. **`(file_id, run_id)` is the version key.** New processing run = new `run_id`; old runs are deleted
   in the same transaction. Manual cleanup is `enlaye-ai/scripts/purge_stale_runs.py`.
3. **Multi-tenancy is manual.** Every frontend DB query must filter by `orgId`/`projectId`; every
   API handler calls `authorizeUser(orgId)`. There is no automatic tenant scoping.
4. **Streaming is NDJSON** (newline-delimited JSON), not SSE — token → final → done. Both the FastAPI
   service and the frontend proxy use this shape.
5. **Cited sources are mandatory** in RAG answers (`[n]` inline citations). Prompts enforce source-grounding.
6. **Secrets come from env vars only.** No hardcoded credentials anywhere; AWS auth via IAM role / Vercel OIDC.

## Glossary

- **Subchunk** — a chunk of document text with its embedding, heading breadcrumb, and provenance (page + bbox).
- **Section** — group of subchunks under one heading; RAG dedups/returns whole sections, not raw subchunks.
- **Project index** — a per-project materialized copy of subchunks (`project_chunk`, HNSW-indexed) for fast project-scoped search.
- **run_id** — monotonically increasing version of a processed file.
- **Automation / Job** — a batch risk-analysis run defined by an S3 manifest of query rows.
- **FieldApps** — a separate, mobile-optimized, lightly-authed frontend surface for field workers logging events.
```
