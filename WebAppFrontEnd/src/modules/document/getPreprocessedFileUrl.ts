import { db } from "@/db";
import { s3Client } from "@/lib/aws-clients";
import { NotFoundError } from "@/utils/api-errors";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { and, eq } from "drizzle-orm";
import { config } from "@/lib/config";
import { getPreprocessedPdfKey } from "./s3";

export { getPreprocessedFileUrl };

const getPreprocessedFileUrl = async ({
  orgId,
  documentId,
  versionId,
}: {
  orgId: string;
  documentId: string;
  versionId: string;
}): Promise<string> => {
  const documentVersion = await db.query.DocumentVersion.findFirst({
    where: (dv) =>
      and(
        eq(dv.orgId, orgId),
        eq(dv.documentId, documentId),
        eq(dv.id, versionId),
      ),
  });

  if (!documentVersion) throw new NotFoundError("Document version not found");

  const key = getPreprocessedPdfKey(documentVersion.fileId);

  // Check that the preprocessed PDF actually exists before issuing a presigned URL
  try {
    await s3Client.send(
      new HeadObjectCommand({ Bucket: config.DOCUMENT_BUCKET, Key: key }),
    );
  } catch {
    throw new NotFoundError("Preprocessed PDF not found");
  }

  const command = new GetObjectCommand({
    Bucket: config.DOCUMENT_BUCKET,
    Key: key,
  });
  return getSignedUrl(s3Client, command, { expiresIn: 900 });
};
