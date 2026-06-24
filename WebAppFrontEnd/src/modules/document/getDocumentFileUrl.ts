import { db } from "@/db";
import { NotFoundError } from "@/utils/api-errors";
import { s3Client } from "@/lib/aws-clients";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { and, eq } from "drizzle-orm";
import { config } from "@/lib/config";
import { getFileKey } from "./s3";

export { getDocumentFileUrl };

const getDocumentFileUrl = async ({
  orgId,
  projectId,
  documentId,
  versionId,
}: {
  orgId: string;
  projectId: string;
  documentId: string;
  versionId: string;
}) => {
  // Get document version with its associated file
  const documentVersion = await db.query.DocumentVersion.findFirst({
    where: (dv) =>
      and(
        eq(dv.orgId, orgId),
        eq(dv.documentId, documentId),
        eq(dv.id, versionId),
      ),
    with: {
      file: {
        columns: {
          id: true,
        },
      },
    },
  });

  if (!documentVersion) throw new NotFoundError("Document version not found");
  if (!documentVersion.file) throw new NotFoundError("File not found");

  const key = getFileKey(documentVersion.file.id);

  // Extract filename from path for Content-Disposition header
  const fileName = documentVersion.path.split("/").pop() || "download";

  const command = new GetObjectCommand({
    Bucket: config.DOCUMENT_BUCKET,
    Key: key,
    ResponseContentDisposition: `inline; filename="${fileName}"`,
  });

  const downloadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });

  return downloadUrl;
};
