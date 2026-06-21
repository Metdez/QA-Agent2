import { authorizeUser } from "@/lib/auth";
import { serverLogger } from "@/lib/logs";
import { removeLeadingDotsAndSlashes } from "@/utils/removeLeadingDotsAndSlashes";
import { getTranslations } from "next-intl/server";
import { getValidationStatus } from "../DocumentManagement/validateFiles";
import { calculateBufferChecksum } from "./calculateFileChecksum";
import { confirmDocumentVersionUpload } from "./confirmDocumentVersionUpload";
import {
  createDocumentVersion,
  IntegrationOptions,
} from "./createDocumentVersion";
import { notifyRejectedFiles } from "./notifyFileUploadIssues";
import {
  isPdfPasswordProtected,
  normalizeContentType,
} from "./passwordProtectedDocument";
import { uploadFile } from "./uploadFile";

export { importExternalFilesToS3 };

/** Minimal descriptor for one external file. Callers may add extra fields (e.g. integrationId) for their downloadFile consumer. */
export type ExternalFileDescriptor = {
  path: string;
  name: string;
  id?: string;
};

type ImportExternalFilesToS3Args = {
  orgId: string;
  projectId: string;
  files: ExternalFileDescriptor[];
  /** Called when the file is about to be processed, so URLs can be fetched just-in-time (e.g. temporary signed URLs). */
  downloadFile: (descriptor: ExternalFileDescriptor) => Promise<File>;
  integrationOptions?: IntegrationOptions;
};

async function importExternalFilesToS3({
  orgId,
  projectId,
  files,
  downloadFile: downloadFileConsumer,
  integrationOptions,
}: ImportExternalFilesToS3Args) {
  await authorizeUser(orgId);

  const t = await getTranslations("fileManager");

  for (const descriptor of files) {
    try {
      const file = await downloadFileConsumer(descriptor);

      const invalidStatus = getValidationStatus(file);

      if (invalidStatus) {
        notifyRejectedFiles({ orgId, projectId }, [
          { name: descriptor.name, reason: t(invalidStatus.reason) },
        ]);
        continue;
      }

      const buffer = await file.arrayBuffer();

      const isPdf =
        normalizeContentType(file.type || "application/octet-stream") ===
        "application/pdf";
      const incompatibilityReason =
        isPdf && (await isPdfPasswordProtected(new Uint8Array(buffer)))
          ? "passwordProtected"
          : undefined;

      const path = removeLeadingDotsAndSlashes(descriptor.path).normalize(
        "NFC",
      );
      const checksum = await calculateBufferChecksum(buffer);
      const { uploadUrl, documentId, documentVersionId } =
        await createDocumentVersion({
          orgId,
          projectId,
          path,
          checksum,
          size: file.size,
          contentType: file.type,
          integrationOptions,
        });

      if (!uploadUrl) continue;

      await uploadFile(
        { name: file.name, mimeType: file.type },
        buffer,
        uploadUrl,
      );

      await confirmDocumentVersionUpload({
        orgId,
        projectId,
        documentId,
        versionId: documentVersionId,
        incompatibilityReason,
      });
    } catch (error) {
      serverLogger.error(
        { err: error },
        "[Unexpected Error] importExternalFilesToS3",
      );

      notifyRejectedFiles({ orgId, projectId }, [
        { name: descriptor.name, reason: t("someFilesFailedToUpload") },
      ]);
    }
  }
}
