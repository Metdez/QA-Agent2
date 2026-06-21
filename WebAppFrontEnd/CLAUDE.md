## Overview

Enlaye AI Risk Assistant - A Next.js 15 web application for construction risk management, featuring AI-powered chat assistants, document processing with RAG (Retrieval-Augmented Generation), field event logging, and Autodesk Construction Cloud integration.

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS 4, shadcn/ui components
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Clerk (multi-organization support)
- **Internationalization**: next-intl (English, Spanish, French)
- **State Management**: TanStack Query (React Query)
- **AWS Services**: S3, Lambda, Bedrock, DynamoDB, SQS, Transcribe
- **Testing**: Jest with React Testing Library

## Development Setup

### Initial Setup

```bash
npm install
```

Create `.env` file with database connection and required environment variables (see README.md for details).

### Database Setup

```bash
# Start PostgreSQL (Docker)
docker run --name postgres-db -e POSTGRES_PASSWORD=enlaye -e POSTGRES_USER=postgres -e POSTGRES_DB=enlaye-dev -p 5432:5432 -d postgres

# Or start existing container
docker start postgres-db

# Seed development database
npm run db:seed:dev
```

### Running the Application

```bash
npm run dev            # Start dev server with Turbopack
npm run build          # Production build
npm run start          # Run production build
```

### Database

See [database.md](docs/database.md).

### Testing

```bash
npx tsc --noEmit       # Run type checks
npm run lint           # Run ESLint
npm test               # Run all tests
```

## Architecture

### Project Structure

- **`src/app/`** - Next.js App Router pages and API routes
  - **`[org]/`** - Organization-scoped routes (main application)
    - **`[project]/`** - Project-scoped features (chat, events, resources)
    - **`(home)/`** - Organization home and project management
  - **`FieldApps/[org]/[project]/`** - Field application for event logging
  - **`api/`** - API route handlers
- **`src/components/`** - Reusable React components
  - **`ui/`** - shadcn/ui components (prefer using these over creating custom components)
- **`src/db/`** - Database layer
  - **`schema.ts`** - Drizzle table definitions (source of truth)
  - **`queries.ts`** - Globally used database queries (avoid adding things here)
  - **`db.ts`** - Database connection setup
- **`src/lib/`** - Utility functions and shared logic
  - **`auth.ts`** - Authentication helpers (Clerk integration)
  - **`aws-clients.ts`** - Centralized AWS SDK client singletons (S3, DynamoDB, Batch, Bedrock, Transcribe); uses Vercel OIDC credentials (`AWS_ROLE_ARN`) in production, falls back to default credential chain locally
  - **`request.ts`** - Client-side fetch utility for TanStack Query
  - **`rag.ts`** - RAG functions (embeddings, retrieval, reranking)
  - **`s3-utils.ts`** - AWS S3 operations
- **`src/i18n/`** - Internationalization configuration
- **`src/messages/`** - Translation files (en.json, es.json, fr.json)
- **`docs/`** - Docs and Architecture Decision Records

### Key Architectural Patterns

#### Authentication & Authorization

- Clerk middleware protects all routes except static assets
- `authenticateUser()` from `src/lib/auth.ts` validates users and returns internal UUID
- Organization membership is managed through Clerk
- Use `getAllUsersFromOrg()` to fetch organization members

#### Database Access

- Drizzle ORM is the single interface to PostgreSQL
- Schema-first approach: modify `src/db/schema.ts`, generate migration, review SQL, then apply
- All foreign keys and relationships are explicitly defined in schema
- Use transactions for multi-step operations

#### Data Sources

- **Primary Database**: PostgreSQL (Neon in production, local for dev)
- **Document Storage**: S3 with project-specific buckets (see `bucketName`, `bucketRegion` in project table)
- **Vectors for RAG**: Currently stored in S3 as FAISS indices, migration to PostgreSQL pgvector planned (see docs/adr/vector-database.md)
- **Automations**: DynamoDB (legacy, should migrate to PostgreSQL)
- **User Management**: Clerk as source of truth

#### RAG Implementation

The application uses a three-stage RAG pipeline:

1. **Embedding**: Query text → vector via AWS Lambda (`embedQuery()` in rag.ts)
2. **Retrieval**: Vector search in S3-stored FAISS indices (`retrieveQuery()`)
3. **Reranking**: Results refined with reranker API (`rerankContexts()`)

Retrieved contexts are stored in PostgreSQL for chat history and feedback tracking.

#### Multi-tenancy

- Routes follow pattern: `/[org]/[project]/*` for organization and project isolation
- Each project has its own S3 bucket and document collection
- Database queries should always filter by `orgId` and/or `projectId`

#### API Architecture

API structure follows a three-layer pattern with proper separation of concerns:

1. **Module Layer** (`src/modules/*/`) - Business logic and data access
   - Pure functions that handle database operations
   - Includes authorization checks via `authorizeUser()`
   - Reusable across different API endpoints
   - Export explicit types for inputs/outputs

2. **Route Layer** (`src/app/api/*/route.ts`) - HTTP handlers
   - For org/project-scoped APIs, use routes under `api/orgs/[orgId]/projects/[projectId]/...` and the shared `paramsSchema` from that segment
   - Wraps module functions with `withErrorHandler()`
   - Validates input with Zod schemas via `parseUserInput()`
   - Exports types for request/response
   - Returns `NextResponse.json()`

3. **Client Layer** (`src/app/api/*/api.ts`) - Typed client functions
   - One file per resource (e.g., `chats/api.ts`, `documents/api.ts`)
   - Re-exports all types from route handlers
   - Provides typed functions using `request()` utility
   - Used by TanStack Query hooks in components

**Key Principles:**

- Use shared `paramsSchema.ts` for common route params (`orgId`, `projectId`)
- Server Actions are not used; always create proper API routes
- Types flow from module → route → client seamlessly
- Each API resource has its own client file following the documents pattern

#### Internationalization

- Locale negotiation: Cookie → Accept-Language header → default to "en"
- Supported locales: en, es, fr
- Use `useTranslations()` hook in components
- Translation keys defined in `src/messages/{locale}.json`

#### Component Development

- Always check if a shadcn/ui component exists before creating custom UI
- Install shadcn/ui components via CLI when needed
- Prefer named exports except where Next.js requires default (pages, layouts)
- Keep components small and focused (single responsibility)
- Minimize nesting; extract logic into pure functions

#### Styling & CSS

Theme tokens live in `src/app/globals.css` (`:root` / `.dark`, mapped in `@theme inline`). Follow these rules when changing UI:

- **Do not edit `src/components/ui/`** — these are shadcn primitives. Style them via `className` on the call site (e.g. `SelectTrigger className="bg-card shadow-xs"`), or wrap them in a shared component under `src/components/shared/`.
- **Prefer semantic tokens over hardcoded colors** — use `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `text-sidebar-foreground`, etc. Avoid hex literals in components; adjust existing semantic tokens in `globals.css` when the palette changes.
- **Dark mode** — theme variables from `globals.css` already switch in `.dark`; no extra `dark:` prefix needed when using them. Only add `dark:` variants for literal colors (`bg-white`, `text-slate-*`, fixed hex) that are not tied to a CSS variable.
- **White surfaces on the gray page background** — the app background is `--background` (`#f0f4f7` in light mode). Inputs, selects, cards, and dropzones on that surface should use `bg-card` (a theme token), not `bg-white`.

#### File Uploads & Document Processing

- Presigned URLs for direct S3 uploads (see `api/file-upload/get-signed-urls`)
- Track upload/processing status in `addedFile` table
- Processing jobs handled by AWS Lambda
- Webhook endpoint refreshes status: `api/webhooks/processed-file/[addedFileId]/refresh-status`

#### Notifications System

- Push notifications supported via Web Push API
- User preferences stored in `user` table (`notificationMutedCategories`, `notificationMinSeverity`)
- Notification state tracked with `notificationLastSeenAt` and per-notification `readAt`
- Categories: REVIEW_REQUIRED, STATUS_UPDATE, PLATFORM_UPDATE, TIPS
- Severities: INFO, WARNING, URGENT

### Important Files

- **`src/db/schema.ts`** - Complete database schema
- **`src/lib/auth.ts`** - Authentication and user management
- **`src/app/layout.tsx`** - Root layout with providers
- **`CLAUDE.md`** - Code style and development guidelines
- **`src/middleware.ts`** - Clerk authentication middleware

## Coding Guidelines

- Make minimal changes required for each task
- Prefer named exports over default exports (except for Next.js pages/layouts)
- Write concise, maintainable code with early returns and minimal nesting
- Type-safe by design; avoid `as` type assertions
- Extract and reuse code instead of duplicating
- For client-side fetching, use TanStack Query with the `request()` utility
- Use shadcn/ui components instead of reimplementing UI
- Avoid global state; keep state as local as possible
- Think through solutions before implementing; discuss alternatives
- For components use, use React.FC-typed arrow functions.
- Follow the step-down rule. Use named exports at the top of the file, except when Next.js expects a default export.

## Testing Strategy

- Jest with jsdom environment for component testing
- Test files located alongside source files with `.test.ts` or `.test.tsx` extension
- Setup file: `src/jest.setup.tsx`
- Limited test coverage currently; expand when working on critical utilities

## API Development Patterns

### 1. Module Function (Business Logic)

Create reusable functions in `src/modules/{domain}/` that handle data access and business logic:

```typescript
// src/modules/chat/deleteSession.ts
import { chatSession, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq, isNull } from "drizzle-orm";

export const deleteSession = async ({
  orgId,
  projectId,
  sessionId,
}: {
  orgId: string;
  projectId: string;
  sessionId: string;
}) => {
  const { userId } = await authorizeUser(orgId);

  const result = await db
    .update(chatSession)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(chatSession.id, sessionId),
        eq(chatSession.userId, userId),
        eq(chatSession.orgId, orgId),
        eq(chatSession.projectId, projectId),
        isNull(chatSession.deletedAt),
      ),
    );

  if (result.rowCount === 0) throw new NotFoundError("Session not found");
};
```

### 2. API Route Handler

Create HTTP endpoints that wrap module functions with validation and error handling:

```typescript
// src/app/api/orgs/[orgId]/projects/[projectId]/chats/[chatSessionId]/route.ts
import { deleteSession } from "@/modules/chat/deleteSession";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

// Import shared params or define inline
const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  chatSessionId: z.string(),
});

export type DeleteSessionResponse = { success: boolean };

export const DELETE = withErrorHandler<DeleteSessionResponse>(
  async (request, context) => {
    const { orgId, projectId, chatSessionId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    await deleteSession({ orgId, projectId, sessionId: chatSessionId });

    return NextResponse.json({ success: true });
  },
);
```

### 3. Client API Functions

Create a typed client API file per resource following the documents pattern:

```typescript
// src/app/api/orgs/[orgId]/projects/[projectId]/chats/api.ts
import type { DeleteSessionResponse } from "./[chatSessionId]/route";
import type { ListSessionsResponse } from "./route";
import { request } from "@/lib/request";

// Re-export all types
export type { DeleteSessionResponse, ListSessionsResponse };

// Export client functions
export { deleteSession, listSessions };

const listSessions = (orgId: string, projectId: string) =>
  request<ListSessionsResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats`,
  );

const deleteSession = (
  orgId: string,
  projectId: string,
  chatSessionId: string,
) =>
  request<DeleteSessionResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats/${encodeURIComponent(chatSessionId)}`,
    { method: "DELETE", headers: { "Content-Type": "application/json" } },
  );
```

### 4. Type Propagation for Updates

For PATCH/PUT endpoints that accept partial updates, define explicit update types:

```typescript
// src/modules/chat/updateMessage.ts
export type UpdateMessageData = {
  feedback?: "POSITIVE" | "NEGATIVE" | null;
  // Add more fields here as needed
};

export const updateMessage = async ({
  data,
  ...context
}: {
  orgId: string;
  projectId: string;
  sessionId: string;
  messageId: string;
  data: UpdateMessageData;
}) => {
  // Implementation...
};

// In route.ts
const patchBodySchema = z.object({
  feedback: z.enum(["POSITIVE", "NEGATIVE"]).nullable().optional(),
}) satisfies z.ZodType<UpdateMessageData>; // Ensures schema matches type
```

### Error Handling

Available error classes from `src/utils/api-errors.ts`:

- `BadRequestError` (400) - Invalid input
- `UnauthorizedError` (401) - Authentication required
- `NotFoundError` (404) - Resource not found
- Generic errors default to 500

Use `parseUserInput()` for validation - it throws `BadRequestError` on invalid Zod schemas.

## AWS Integration

The application integrates with several AWS services:

- **S3**: Document storage, vector indices, automation results
- **Lambda**: Document processing, query embedding, vector retrieval, reranking
- **Bedrock**: LLM inference for chat responses
- **Transcribe**: Audio-to-text for voice notes in field events
- **DynamoDB**: Legacy automation storage (migrate to PostgreSQL)
- **SQS**: Async Job queue for legacy automations
- **Batch**: Async jobs for document processing and automations (job creation via `POST .../automations/job`)

## External Integrations

- **Clerk**: Authentication and organization management
- **PostHog**: Analytics and feature flags
- **Autodesk Construction Cloud (ACC)**: Project synchronization, issue management
  - OAuth tokens stored in `autodeskSession` table
  - Token refresh handled in `src/lib/autodeskTokens/tokens-expiration.ts`

## Path Aliases

TypeScript paths configured with `@/*` mapping to `src/*` for clean imports.
