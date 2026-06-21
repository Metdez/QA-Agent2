import { db } from "@/db";
import {
  Document,
  DocumentVersion,
  File,
  type IncompatibleFileReason,
} from "@/db/schema";
import { batchClient, s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { getCorrelationId, serverLogger } from "@/lib/logs";
import { BadRequestError, NotFoundError } from "@/utils/api-errors";
import {
  SubmitJobCommand,
  SubmitJobCommandOutput,
} from "@aws-sdk/client-batch";
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { spawn } from "child_process";
import { createHash } from "crypto";
import { and, eq } from "drizzle-orm";
import { getDocumentFileIncompatibilityReason } from "./documentFileCompatibility";
import { getFileKey } from "./s3";
import { limitFunction } from "p-limit";

const isS3ObjectNotFoundError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "$metadata" in error &&
  (error as { $metadata?: { httpStatusCode?: number } }).$metadata
    ?.httpStatusCode === 404;

/**
 * Run document processing script locally via subprocess.
 * Passes File.contentType (MIME); script derives logical type and never uses file extension.
 */
const runDocumentProcessingLocally = async (
  fileId: string,
  contentType: string,
) => {
  await new Promise<void>((resolve, reject) => {
    const documentProcessingPath = "../enlaye-ai/enlaye-document-processing";

    serverLogger.info({ fileId, contentType }, "Processing document locally");

    const child = spawn(
      "uv",
      ["run", "python", "main.py", fileId, contentType],
      {
        cwd: documentProcessingPath,
        stdio: "inherit",
        env: {
          NODE_ENV: process.env.NODE_ENV,
          AWS_PROFILE: process.env.AWS_PROFILE,
          TESSDATA_PREFIX: "/opt/homebrew/share/tessdata/",
          PATH: process.env.PATH,
          HOME: process.env.HOME,
        },
      },
    );

    child.on("close", (code) => (code === 0 ? resolve() : reject()));
    child.on("error", reject);
  })
    .then(async () => {
      await db
        .update(File)
        .set({ status: "COMPLETE", updatedAt: new Date() })
        .where(eq(File.id, fileId));
    })
    .catch(async () => {
      await db
        .update(File)
        .set({ status: "ERROR", updatedAt: new Date() })
        .where(eq(File.id, fileId));
    });
};

const runDocumentProcessingLocallyWithQueue = limitFunction(
  runDocumentProcessingLocally,
  {
    concurrency: 2,
  },
);

const submitJobToAwsBatch = async (
  s3Key: string,
  fileId: string,
  contentType: string,
) => {
  const hash = createHash("sha256")
    .update(s3Key)
    .digest("base64url")
    .substring(0, 10);
  const jobName = `document-processing-${hash}`;

  const job = await batchClient.send(
    new SubmitJobCommand({
      jobName,
      jobQueue: config.DOCUMENT_PROCESSING_QUEUE,
      jobDefinition: config.DOCUMENT_PROCESSING_JOB_DEFINITION,
      containerOverrides: {
        command: [fileId, contentType],
        environment: [{ name: "CORRELATION_ID", value: getCorrelationId() }],
      },
    }),
  );
  return job;
};

const runDocumentProcessing = async ({
  fileId,
  contentType,
  s3Key,
}: {
  fileId: string;
  contentType: string;
  s3Key: string;
}): Promise<SubmitJobCommandOutput | undefined> => {
  if (process.env.NODE_ENV === "development") {
    void runDocumentProcessingLocallyWithQueue(fileId, contentType);
    return undefined;
  }

  return await submitJobToAwsBatch(s3Key, fileId, contentType);
};

const confirmDocumentVersionUpload = async ({
  orgId,
  projectId,
  documentId,
  versionId,
  incompatibilityReason: fallbackIncompatibilityReason,
}: {
  orgId: string;
  projectId: string;
  documentId: string;
  versionId: string;
  incompatibilityReason?: IncompatibleFileReason;
}) => {
  const result = await db
    .select({
      documentVersion: DocumentVersion,
      file: {
        id: File.id,
        contentType: File.contentType,
        size: File.size,
      },
    })
    .from(DocumentVersion)
    .innerJoin(File, eq(DocumentVersion.fileId, File.id))
    .innerJoin(Document, eq(DocumentVersion.documentId, Document.id))
    .where(
      and(
        eq(DocumentVersion.orgId, orgId),
        eq(DocumentVersion.documentId, documentId),
        eq(DocumentVersion.id, versionId),
        eq(Document.projectId, projectId),
      ),
    )
    .limit(1);

  const row = result[0];
  if (!row) throw new NotFoundError("Document version not found");

  const { documentVersion, file } = row;

  const fileId = documentVersion.fileId;

  const s3Key = getFileKey(fileId);

  try {
    // Verify file exists in S3
    const s3Object = await s3Client.send(
      new HeadObjectCommand({ Bucket: config.DOCUMENT_BUCKET, Key: s3Key }),
    );
    if (!s3Object) throw new Error("File has not uploaded correctly");

    const incompatibilityReason =
      getDocumentFileIncompatibilityReason({
        size: file.size,
        contentType: file.contentType,
      }) ?? fallbackIncompatibilityReason;

    if (incompatibilityReason) {
      const [updatedFile] = await db
        .update(File)
        .set({
          status: "INCOMPATIBLE",
          error: incompatibilityReason,
          updatedAt: new Date(),
        })
        .where(eq(File.id, fileId))
        .returning();

      return {
        id: updatedFile.id,
        status: updatedFile.status,
        error: incompatibilityReason,
      };
    }

    const job = await runDocumentProcessing({
      fileId,
      contentType: file.contentType,
      s3Key,
    });

    const [updatedFile] = await db
      .update(File)
      .set({
        status: "PROCESSING",
        updatedAt: new Date(),
        awsJobId: job?.jobId,
      })
      .where(eq(File.id, fileId))
      .returning();

    return {
      id: updatedFile.id,
      status: updatedFile.status,
      error: updatedFile.error ?? undefined,
    };
  } catch (error) {
    await db
      .update(File)
      .set({
        status: "ERROR",
        updatedAt: new Date(),
      })
      .where(eq(File.id, fileId))
      .returning();

    if (isS3ObjectNotFoundError(error)) {
      throw new BadRequestError(
        "The file was not found in storage. The upload may have failed, or the app may be using a different bucket or key than the presigned upload URL.",
      );
    }

    throw error;
  }
};

export { confirmDocumentVersionUpload };
