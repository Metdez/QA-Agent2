import { db, getProjectById } from "@/db";
import { Document, DocumentVersion, File } from "@/db/schema";
import { authorizeUser } from "@/lib/auth";
import { s3Client } from "@/lib/aws-clients";
import { NotFoundError } from "@/utils/api-errors";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { and, eq, isNull, sql } from "drizzle-orm";
import { isUploadingStale } from "./isUploadingStale";
import { config } from "@/lib/config";
import { getFileKey } from "./s3";

export { createDocumentVersion };

export type {
  CreateDocumentVersionDeps,
  CreateDocumentVersionInput,
  CreateDocumentVersionOutput,
  IntegrationOptions,
};

type IntegrationOptions = {
  id?: string;
  type?: "autodesk" | "microsoft";
};

type CreateDocumentVersionInput = {
  orgId: string;
  projectId: string;
  path: string;
  checksum: string;
  size: number;
  contentType: string;
  integrationOptions?: IntegrationOptions;
};

type CreateDocumentVersionOutput = {
  documentId: string;
  documentVersionId: string;
  /** upload can be skipped if the file is already in the system */
  uploadUrl?: string;
};

type CreateDocumentVersionDeps = {
  generateUploadUrl?: (fileId: string, contentType: string) => Promise<string>;
};

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const defaultGenerateUploadUrl = async (
  fileId: string,
  contentType: string,
): Promise<string> => {
  const command = new PutObjectCommand({
    Bucket: config.DOCUMENT_BUCKET,
    Key: getFileKey(fileId),
    ContentType: contentType || "application/octet-stream",
  });
  return getSignedUrl(s3Client, command, { expiresIn: 3600 });
};

/**
 * Creates or reuses a document version for a given file arriving at a path.
 *
 * File and document/version resolution are independent of each other:
 *   - Files are content-addressed (by checksum) and shared across the entire
 *     system. The same bytes are the same file regardless of which document,
 *     project, or integration they come from.
 *   - Documents and versions are path-addressed and scoped to a project and
 *     integration. Integration options affect only which document a version
 *     belongs to; they have no bearing on file resolution.
 *
 * FILE (content-addressed by checksum):
 *   - Unknown checksum          → create file record (UPLOADING), upload needed
 *   - UPLOADING, not stuck      → upload already in progress, no new URL
 *   - UPLOADING, stuck (>10min) → previous upload silently failed, upload needed
 *   - Terminal (COMPLETE/ERROR/INCOMPATIBLE) → content already stored, no upload
 *
 * DOCUMENT & VERSION (path-addressed, integration-scoped):
 *   - New path                  → always creates a new document
 *   - Existing path             → reuses the existing document
 *   - Same path + same checksum → returns the existing version unchanged, never creates a duplicate
 *
 * uploadUrl is returned only when a file upload is needed.
 */
const createDocumentVersion = async (
  {
    orgId,
    projectId,
    path,
    checksum,
    size,
    contentType,
    integrationOptions,
  }: CreateDocumentVersionInput,
  {
    generateUploadUrl = defaultGenerateUploadUrl,
  }: CreateDocumentVersionDeps = {},
): Promise<CreateDocumentVersionOutput> => {
  const { userId } = await authorizeUser(orgId);
  const project = await getProjectById(orgId, projectId);
  if (!project) throw new NotFoundError("Project not found");

  const { file, needsUpload, documentVersion } = await db.transaction(
    async (tx) => {
      const { file, needsUpload } = await findOrCreateFile(tx, {
        checksum,
        size,
        contentType,
      });
      const documentVersion = await findOrCreateDocumentVersion(tx, {
        orgId,
        projectId,
        path,
        fileId: file.id,
        userId,
        integrationOptions,
      });
      return { file, needsUpload, documentVersion };
    },
  );

  const uploadUrl = needsUpload
    ? await generateUploadUrl(file.id, contentType)
    : undefined;

  return {
    documentId: documentVersion.documentId,
    documentVersionId: documentVersion.id,
    uploadUrl,
  };
};

const findOrCreateFile = async (
  tx: Tx,
  {
    checksum,
    size,
    contentType,
  }: { checksum: string; size: number; contentType: string },
): Promise<{ file: typeof File.$inferSelect; needsUpload: boolean }> => {
  const existing = await tx.query.File.findFirst({
    where: eq(File.checksum, checksum),
  });

  if (existing) {
    const isStuck =
      existing.status === "UPLOADING" && isUploadingStale(existing.updatedAt);
    return { file: existing, needsUpload: isStuck };
  }

  const [file] = await tx
    .insert(File)
    .values({ checksum, size, contentType, status: "UPLOADING" })
    .onConflictDoUpdate({
      target: File.checksum,
      set: { checksum: sql`excluded.checksum` },
    })
    .returning();
  return { file, needsUpload: true };
};

const findOrCreateDocumentVersion = async (
  tx: Tx,
  {
    orgId,
    projectId,
    path,
    fileId,
    userId,
    integrationOptions,
  }: {
    orgId: string;
    projectId: string;
    path: string;
    fileId: string;
    userId: string;
    integrationOptions?: IntegrationOptions;
  },
): Promise<{ id: string; documentId: string }> => {
  const integrationCondition = getIntegrationCondition(integrationOptions);

  const existingVersions = await tx
    .select({
      id: DocumentVersion.id,
      documentId: DocumentVersion.documentId,
      fileId: DocumentVersion.fileId,
    })
    .from(DocumentVersion)
    .leftJoin(Document, eq(DocumentVersion.documentId, Document.id))
    .where(
      and(
        eq(DocumentVersion.orgId, orgId),
        eq(DocumentVersion.path, path),
        isNull(DocumentVersion.deletedAt),
        isNull(Document.deletedAt),
        eq(Document.projectId, projectId),
        integrationCondition,
      ),
    );

  const matchingVersion = existingVersions.find((v) => v.fileId === fileId);
  if (matchingVersion) return matchingVersion;

  const documentId =
    existingVersions[0]?.documentId ??
    (await createDocument(tx, {
      orgId,
      projectId,
      userId,
      integrationOptions,
    }));

  // Idempotency guard against concurrent inserts for the same document + file.
  const existingVersion = await tx.query.DocumentVersion.findFirst({
    where: and(
      eq(DocumentVersion.documentId, documentId),
      eq(DocumentVersion.fileId, fileId),
      isNull(DocumentVersion.deletedAt),
    ),
  });
  if (existingVersion) return existingVersion;

  const [documentVersion] = await tx
    .insert(DocumentVersion)
    .values({ orgId, documentId, fileId, path, uploadedBy: userId })
    .returning();

  await tx
    .update(Document)
    .set({ currentVersionId: documentVersion.id })
    .where(eq(Document.id, documentId));

  return documentVersion;
};

const createDocument = async (
  tx: Tx,
  {
    orgId,
    projectId,
    userId,
    integrationOptions,
  }: {
    orgId: string;
    projectId: string;
    userId: string;
    integrationOptions?: IntegrationOptions;
  },
): Promise<string> => {
  const [document] = await tx
    .insert(Document)
    .values({
      orgId,
      projectId,
      currentVersionId: null,
      createdBy: userId,
      updatedBy: userId,
    })
    .returning();

  if (integrationOptions?.id && integrationOptions?.type) {
    const column =
      integrationOptions.type === "autodesk"
        ? ("autodeskIntegrationId" as const)
        : ("microsoftIntegrationId" as const);
    await tx
      .update(Document)
      .set({ [column]: integrationOptions.id })
      .where(eq(Document.id, document.id));
  }

  return document.id;
};

const getIntegrationCondition = (integrationOptions?: IntegrationOptions) => {
  if (integrationOptions?.id)
    switch (integrationOptions.type) {
      case "autodesk":
        return eq(Document.autodeskIntegrationId, integrationOptions.id);
      case "microsoft":
        return eq(Document.microsoftIntegrationId, integrationOptions.id);
    }

  return and(
    isNull(Document.autodeskIntegrationId),
    isNull(Document.microsoftIntegrationId),
  );
};
