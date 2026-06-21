import { db, Document, DocumentVersion } from "@/db";
import { File } from "@/db/schema";
import { authorizeUser } from "@/lib/auth";
import { cancelBatchJob } from "@/lib/cancelBatchJob";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { SourceKind } from "./DocumentTree/types";

export const deleteDocument = async ({
  orgId,
  projectId,
  documentId,
  sourceKind,
}: {
  orgId: string;
  projectId: string;
  documentId: string;
  sourceKind: SourceKind;
}) => {
  const { userId } = await authorizeUser(orgId);

  // NOTE : We should not be able to delete a document that is not from Enlaye,
  // will disapear when real documentsintegration sync is implemented
  const whereSource = getWhereSource(sourceKind);

  const result = await db
    .update(Document)
    .set({ deletedAt: new Date(), deletedBy: userId })
    .where(
      and(
        eq(Document.id, documentId),
        eq(Document.projectId, projectId),
        eq(Document.orgId, orgId),
        isNull(Document.deletedAt),
        whereSource,
      ),
    )
    .returning()
    .then((rows) => rows[0]);

  if (!result) throw new NotFoundError("Document not found");

  const currentVersionId = result.currentVersionId;
  if (!currentVersionId) return;

  const currentVersionFile = await db
    .select({
      fileId: DocumentVersion.fileId,
      awsJobId: File.awsJobId,
    })
    .from(DocumentVersion)
    .innerJoin(File, eq(DocumentVersion.fileId, File.id))
    .where(eq(DocumentVersion.id, currentVersionId))
    .limit(1)
    .then((rows) => rows[0]);

  if (currentVersionFile?.awsJobId) {
    const duplicateVersions = await db
      .select({ id: DocumentVersion.id })
      .from(DocumentVersion)
      .where(eq(DocumentVersion.fileId, currentVersionFile.fileId))
      .limit(1);

    if (duplicateVersions.length === 0) {
      await cancelBatchJob(currentVersionFile.awsJobId);
    }
  }

  await db
    .update(DocumentVersion)
    .set({ deletedAt: new Date(), deletedBy: userId })
    .where(eq(DocumentVersion.id, currentVersionId));
};

const getWhereSource = (sourceKind: SourceKind) => {
  if (sourceKind === SourceKind.AUTODESK) {
    return isNotNull(Document.autodeskIntegrationId);
  }
  if (sourceKind === SourceKind.MICROSOFT) {
    return isNotNull(Document.microsoftIntegrationId);
  }
  return and(
    isNull(Document.autodeskIntegrationId),
    isNull(Document.microsoftIntegrationId),
  );
};
