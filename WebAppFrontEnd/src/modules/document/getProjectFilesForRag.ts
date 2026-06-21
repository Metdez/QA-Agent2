import { db, Document, DocumentVersion, File } from "@/db";
import { and, eq, isNull } from "drizzle-orm";

export type ProjectFileForRag = {
  fileId: string;
  fileName: string;
  documentId: string;
  documentVersionId: string;
};

/**
 * Returns all COMPLETE project files for RAG in a single query.
 * When the same file (same fileId) appears under multiple documents, one row is returned per fileId.
 */
export async function getProjectFilesForRag({
  orgId,
  projectId,
}: {
  orgId: string;
  projectId: string;
}): Promise<ProjectFileForRag[]> {
  const rows = await db
    .select({
      fileId: DocumentVersion.fileId,
      fileName: DocumentVersion.path,
      documentId: DocumentVersion.documentId,
      documentVersionId: DocumentVersion.id,
    })
    .from(Document)
    .innerJoin(
      DocumentVersion,
      eq(Document.currentVersionId, DocumentVersion.id),
    )
    .innerJoin(File, eq(DocumentVersion.fileId, File.id))
    .where(
      and(
        eq(Document.orgId, orgId),
        eq(Document.projectId, projectId),
        isNull(Document.deletedAt),
        eq(File.status, "COMPLETE"),
      ),
    );

  const byFileId = new Map<string, ProjectFileForRag>();
  for (const row of rows) {
    if (!byFileId.has(row.fileId)) {
      byFileId.set(row.fileId, {
        fileId: row.fileId,
        fileName: row.fileName,
        documentId: row.documentId,
        documentVersionId: row.documentVersionId,
      });
    }
  }
  return Array.from(byFileId.values());
}
