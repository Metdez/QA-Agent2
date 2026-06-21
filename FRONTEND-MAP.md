# Frontend Map — `WebAppFrontEnd/` (Next.js 16)

> Cross-cutting context is in **[AGENTS.md](AGENTS.md)**. Backend is **[BACKEND-MAP.md](BACKEND-MAP.md)**.
> Repo coding rules: `WebAppFrontEnd/CLAUDE.md` (read it before editing — it is the design-rationale source of truth).

## Overview

**Next.js 16 App Router**, React 19, TypeScript (strict), path alias `@/* → src/*`. It is both the web
UI **and** its own backend-for-frontend (route handlers under `src/app/api/`). It owns the relational
database of record (orgs, projects, chat history, document metadata, integrations) via **Drizzle ORM**
on PostgreSQL (Neon in prod). It proxies/streams to the Python FastAPI service for RAG/chat and
orchestrates AWS (S3 uploads, Batch jobs, Bedrock, Transcribe).

**Key deps:** Clerk v7 (auth + multi-org), TanStack Query v5 (server state), Drizzle 0.45, shadcn/ui +
Radix + Tailwind 4, next-intl (en/es/fr), PostHog. **No Redux/Zustand. No Server Actions** (use API routes).

```
WebAppFrontEnd/src/
├── app/         # App Router: pages, layouts, AND /api route handlers (158 files)
├── modules/     # business logic per domain — the real backend code (213 files)
├── components/  # UI: ui/ (shadcn) + shared/ + feature folders (245 files)
├── db/          # Drizzle: schema.ts (source of truth), relations.ts, db.ts, queries.ts
├── lib/         # infra: auth, aws-clients, config, request, bedrock-config, rag, logging
├── hooks/       # small focused React hooks
├── utils/       # api-errors, validation, formatting, tree helpers
├── i18n/ + messages/  # next-intl config + en/es/fr JSON
└── tests/       # Jest + RTL
```

---

## §Routing — `src/app/`

App Router. **All route params are Promises** — `const { org, project } = await params;`.
Org param must be a valid **UUID** (org layout redirects otherwise).

- **Public:** `/`, `/changelog`, `/resources`, `/release-information`, `/help/tutorials`, `/auth/{autodesk,microsoft}/{callback,disconnect}`.
- **Org-scoped `/[org]/...`:** `/projects` (home), `/automations[/builder/[id]]`, `/Shared`, `/eula`, `/Risk-Assistant-{Procedures,REX}`.
- **Project-scoped `/[org]/[project]/...`:** `/ProjectChat/[chatId]`, `/ChatHistory`, `/DocumentManagement/[[...dir]]`, `/FieldEventLog/[id]`, `/RisksAndOpportunities`, `/automations/{builder,library,outcome}`, `/Notifications`.
- **FieldApps `/FieldApps/[org]/[project]/...`:** separate mobile-optimized, lightly-authed surface (its own `"use client"` layout) for field workers logging events.

**Layout/provider stack** (`src/app/layout.tsx`, outside-in): ClerkProvider → PostHogProvider →
Providers (TanStack Query + theme + intl) → NextIntlClientProvider → EulaWrapper → Toaster.
Org layout adds SidebarProvider + Navbar + EnlayeSidebar + UploadsProvider.

### API route handlers (`src/app/api/`)
REST under `/api/orgs/[orgId]/projects/[projectId]/...`: `chats` (+ `/stream`, `/improve-query`, message contexts),
`documents` (+ version file/preprocessed/confirm-upload), `field-events`, `automations[/jobs]`,
`integrations/{autodesk,microsoft}`. Plus `/api/notifications/*`, `/api/file-upload/get-signed-urls`,
`/api/transcribe-audio`, `/api/set-locale`, `/api/push/subscribe`, `/api/cron/refresh-stale-file-statuses`.
**Webhooks** (`/api/webhooks/{batch-job-state-change,automation-job-status}`) are Clerk-exempt — secured by `x-webhook-secret`.

---

## §3-Layer API pattern (the core convention)

Every feature is split into three layers — when adding a field you must update **all three** (TypeScript won't catch the gap):

```
1. Module fn   src/modules/{domain}/doThing.ts
   - business logic + DB access; FIRST line: const { userId, org } = await authorizeUser(orgId)
   - exports its own input/output types; throws typed errors; no React imports
2. Route       src/app/api/.../route.ts
   - parseUserInput(zodSchema, body) → withErrorHandler<Resp>(async (req, ctx) => …) → NextResponse.json
   - imports shared paramsSchema.ts from the parent segment
3. Client API  src/app/api/.../api.ts
   - re-exports route types; typed request<Resp>(url) wrappers consumed by TanStack Query hooks
```

Streaming endpoints (`chats/stream`, `messages/stream`) use **NDJSON** (`token → final → done`), parsed
client-side by `lib/fetchNdjsonStream.ts`.

---

## §Modules — `src/modules/` (business logic)

Domain-driven, no React, Node-compatible. Inventory: `chat`, `document` (S3 + versioning + checksum dedup),
`DocumentManagement` (browser/tree UI queries), `fieldEvent` (calls external backend for transcript analysis),
`automations` + `automationsJobs`, `project`, `notifications`, `users`, `autodesk`, `microsoft`,
`integrations`, `riskRegister`, `compare`, `rag`.

Conventions: functions take `{ orgId, projectId, ...args }`; **authorize first**; Drizzle for all queries;
soft deletes via `deletedAt` (remember `isNull(deletedAt)`); multi-tenant filter on every query; larger
domains use `queries/`, `crud/`, `server/` subfolders; explicit imports (no index barrels).

---

## §Database — `src/db/` (Drizzle + Postgres)

- **`schema.ts`** is the single source of truth (~42 tables, ~20 enums). `db.ts` picks Neon vs node-postgres
  via `DATABASE_CONNECTOR`. `relations.ts` for `db.query.*` joins. `queries.ts` for a few global queries (avoid adding more — use modules).
- **Migrations are manual:** edit schema → `npm run db:generate` → review SQL in `drizzle/` → `npm run db:migrate`. Commit both. `npm run db:studio` / `db:seed:dev` for local.
- Notable tables: `organization`/`project`/`user` (user holds notification prefs); `chatSession`/`projectChatMessage`/`messageSubchunk`/`messageDocumentVersion`; `Document`→`DocumentVersion`→`File` (physical, deduped by checksum) + `Subchunk`; `autodeskIntegration`/`microsoftIntegration` (+ OAuth `*Session`); `fieldEvent`/`eventAnalysisQuery`; `automation`/`automationJob`; `risk`; `notification`/`userPushSubscription`.
- **Document ownership** (ADR `docs/adr/2025-10-21`): exactly one of `projectId|autodeskIntegrationId|microsoftIntegrationId|userId|orgId` set (app-enforced, no DB constraint). S3 key `{org}/{fileId}/{filename}`.
- **Vector DB** (ADR `2025-10-10`): moving to Postgres+pgvector; legacy FAISS-in-S3 still present. RAG context state spans S3 (vectors) + PG (history) during migration.

---

## §Components — `src/components/`

- **`ui/`** (34, shadcn/ui "New York" + Radix, Lucide icons, `cva` variants) — **never edit directly**; style via `className` at call sites or wrap in `shared/`.
- **`shared/`** (13) — `pagination`, `table` (TanStack Table, note `"use no memo"`), `confirm-popup`, etc.
- **Feature folders** (PascalCase): `Chat/`, `Automations/`, `AutomationsJobs/`, `Layout/` (`EnlayeSidebar`), `ProjectHome/`, `fieldEvents/`, `Notifications/`, `document-preview/`, `FileTreeSelector/`, `icons/` (28 custom SVGs).
- **Styling:** Tailwind 4, **semantic tokens only** (`bg-card`, `text-foreground`, `bg-primary`…) defined in `globals.css` `:root`/`.dark`. Use `bg-card` (not `bg-white`) for surfaces; dark mode auto-switches — only use `dark:` for literal non-token colors.
- **Conventions:** TypeScript, named exports (default only where Next.js requires), `cva` + `VariantProps`, `forwardRef` for DOM, root files kebab-case / dirs PascalCase, `useTranslations()` for all copy.

---

## §lib/ infrastructure highlights
`auth.ts` (`authenticateUser` React-cached, `authorizeUser`, Clerk sync), `aws-clients.ts` (singleton S3/Batch/Bedrock/Transcribe; Vercel OIDC `AWS_ROLE_ARN` prod / default chain local), `config.ts` (Zod-validated env, **throws in tests** to block external calls), `bedrock-config.ts`, `rag.ts` (embed/retrieve/rerank via Lambda — legacy path), `request.ts`, `fetchNdjsonStream.ts`, `featureFlags.ts` (gated on `org.isInternal`), `logs/` (pino + AsyncLocalStorage correlation IDs).

## §Testing / build / deploy
Jest 30 + RTL (jsdom, `@/*` alias, setup `src/jest.setup.tsx`); coverage is minimal today.
ESLint: Next core-web-vitals + TS + TanStack Query plugin; **`as` assertions disallowed**, no non-null `!` (warn).
Vercel cron: `/api/cron/refresh-stale-file-statuses` at `0 3 */2 * *`. `npm run dev` = Turbopack. `npm run generate:api` regenerates types from the Python OpenAPI schema.

## Top gotchas (whole frontend)
1. **Multi-tenancy + authorize are manual & per-operation** — easy to forget in a new module fn (security bug).
2. **3 layers must stay in sync** — module type ↔ route Zod schema ↔ client api fn.
3. **Soft deletes** — filter `isNull(deletedAt)` or deleted rows resurface.
4. **Params are Promises** — always `await params`.
5. **NDJSON streaming is fragile** — both ends must parse `token/final/done` exactly.
6. **next-intl** — every string key must exist in all of en/es/fr (`npm run check:i18n`); Clerk UI locale is mapped from next-intl locale.
7. **Migrations manual** — never hand-edit generated SQL; commit `schema.ts` + `drizzle/*` together.
```
