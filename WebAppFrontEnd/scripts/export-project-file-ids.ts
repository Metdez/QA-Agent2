#!/usr/bin/env tsx
/**
 * Export the current file IDs for a project as JSON compatible with
 * enlaye-ai/scripts/sync_project_index.py.
 *
 * Usage:
 *   npx tsx scripts/export-project-file-ids.ts <project-id>
 *
 * Output (stdout):
 *   { "project_id": "<uuid>", "file_ids": ["<uuid>", ...] }
 *
 * Pipe to a file and pass to the enlaye-ai sync script:
 *   npx tsx scripts/export-project-file-ids.ts <project-id> > mapping.json
 *   cd ../enlaye-ai && uv run python scripts/sync_project_index.py mapping.json
 */

import "dotenv/config";
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Document, DocumentVersion, File } from "@/db/schema";

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");

const projectId = process.argv[2];
if (!projectId) {
  console.error(
    "Usage: npx tsx scripts/export-project-file-ids.ts <project-id>",
  );
  process.exit(1);
}

const db = drizzle(DATABASE_URL);

async function main() {
  const rows = await db
    .selectDistinct({ fileId: DocumentVersion.fileId })
    .from(DocumentVersion)
    .innerJoin(Document, eq(Document.id, DocumentVersion.documentId))
    .innerJoin(File, eq(File.id, DocumentVersion.fileId))
    .where(
      and(
        eq(Document.projectId, projectId),
        isNull(DocumentVersion.deletedAt),
        isNull(Document.deletedAt),
        eq(File.status, "COMPLETE"),
      ),
    );

  const output = {
    project_id: projectId,
    file_ids: rows.map((r) => r.fileId),
  };

  process.stdout.write(JSON.stringify(output, null, 2) + "\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
