import { authorizeUser } from "@/lib/auth";
import { downloadFileFromUrl } from "@/modules/document/downloadFile";
import {
  type ExternalFileDescriptor,
  importExternalFilesToS3,
} from "@/modules/document/importExternalFilesToS3";
import { joinDestinationAndPath } from "@/modules/document/joinDestinationPath";
import { ImportFileOptions } from "@/modules/integrations/types";
import { NotFoundError } from "@/utils/api-errors";
import { AccFile, formatToDmProjectId } from "../api/documentTypes";
import { getVersionDownloadUrl } from "../api/getVersionDownloadUrl";
import { findAutodeskIntegration } from "../db/queries/integrations";

export { importFiles };

const importFiles = async (
  files: AccFile[],
  token: string,
  orgId: string,
  projectId: string,
  importFileOptions?: ImportFileOptions,
): Promise<void> => {
  await authorizeUser(orgId);

  const integration = await findAutodeskIntegration(projectId);
  if (!integration) {
    throw new NotFoundError("No autodesk integration found");
  }

  const dmProjectId = formatToDmProjectId(integration.accProjectId);

  // Consumer to download the file from the URL
  const downloadFile = async (
    descriptor: ExternalFileDescriptor,
  ): Promise<File> => {
    const accFile = files.find((x) => x.id === descriptor.id);
    if (!accFile) {
      throw new Error(`AccFile not found: ${descriptor.id}`);
    }
    const downloadUrl = await getVersionDownloadUrl(
      token,
      dmProjectId,
      accFile.versionId,
    );
    return downloadFileFromUrl({ name: descriptor.name, downloadUrl });
  };

  const descriptors: ExternalFileDescriptor[] = files.map((f) => ({
    path: joinDestinationAndPath(importFileOptions?.destinationPath, f.path),
    name: f.name,
    id: f.id,
  }));

  await importExternalFilesToS3({
    orgId,
    projectId,
    files: descriptors,
    downloadFile,
    integrationOptions: {
      id: integration.id,
      type: "autodesk",
    },
  });
};
