import { db, Document, DocumentVersion } from "@/db";
import { BadRequestError } from "@/utils/api-errors";
import { and, eq, inArray, isNull } from "drizzle-orm";

export async function resolveFilesForRag({
  orgId,
  projectId,
  documentVersionIds,
}: {
  orgId: string;
  projectId: string;
  documentVersionIds: string[];
}) {
  if (documentVersionIds.length === 0) {
    return [];
  }

  const versions = await db.query.DocumentVersion.findMany({
    where: and(
      inArray(DocumentVersion.id, documentVersionIds),
      eq(DocumentVersion.orgId, orgId),
    ),
    with: {
      document: {
        columns: {
          projectId: true,
        },
      },
      file: {
        columns: {
          status: true,
        },
      },
    },
  });

  // Validate all versions belong to this project
  const validVersions = versions.filter(
    (v) => v.document.projectId === projectId,
  );

  if (validVersions.length !== documentVersionIds.length) {
    throw new BadRequestError(
      "One or more document versions not found or not in this project",
    );
  }

  // Optionally validate file status is COMPLETE
  for (const version of validVersions) {
    if (version.file.status !== "COMPLETE") {
      throw new BadRequestError(
        `Document "${version.path}" is not ready for RAG (status: ${version.file.status})`,
      );
    }
  }

  return validVersions.map((v) => ({
    fileId: v.fileId,
    fileName: v.path,
    documentVersionId: v.id,
    documentId: v.documentId,
  }));
}

/**
 * Reverse-lookup: given a set of file IDs (from RAG contexts), resolve the
 * current document version for each file in this project.
 *
 * "Current" is defined by Document.currentVersionId — the version actively
 * referenced by a non-deleted document. Used when project-index mode is
 * active and file IDs come from enlaye-ai contexts rather than client selection.
 */
export async function resolveDocumentVersionsByFileIds({
  orgId,
  projectId,
  fileIds,
}: {
  orgId: string;
  projectId: string;
  fileIds: string[];
}) {
  if (fileIds.length === 0) return [];

  const rows = await db
    .select({
      fileId: DocumentVersion.fileId,
      path: DocumentVersion.path,
      documentVersionId: DocumentVersion.id,
      documentId: DocumentVersion.documentId,
    })
    .from(Document)
    .innerJoin(
      DocumentVersion,
      eq(Document.currentVersionId, DocumentVersion.id),
    )
    .where(
      and(
        inArray(DocumentVersion.fileId, fileIds),
        eq(Document.projectId, projectId),
        eq(Document.orgId, orgId),
        isNull(Document.deletedAt),
      ),
    );

  return rows.map((r) => ({
    fileId: r.fileId,
    fileName: r.path,
    documentVersionId: r.documentVersionId,
    documentId: r.documentId,
  }));
}
