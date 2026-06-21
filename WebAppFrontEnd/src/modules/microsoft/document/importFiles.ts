import { authorizeUser } from "@/lib/auth";
import { downloadFileFromUrl } from "@/modules/document/downloadFile";
import {
  type ExternalFileDescriptor,
  importExternalFilesToS3,
} from "@/modules/document/importExternalFilesToS3";
import { joinDestinationAndPath } from "@/modules/document/joinDestinationPath";
import { ImportFileOptions } from "@/modules/integrations/types";
import { NotFoundError } from "@/utils/api-errors";
import { getItemDownloadUrl } from "../graph/getItemDownloadUrl";
import { getMicrosoftIntegrations } from "../queries/integrations/queries";
import type { MicrosoftIntegration, SharepointLookupFile } from "../types";

export { importFiles };

const groupFilesByIntegration = (
  files: Pick<SharepointLookupFile, "id" | "name" | "path" | "integrationId">[],
): Map<
  string,
  Pick<SharepointLookupFile, "id" | "name" | "path" | "integrationId">[]
> => {
  const filesByIntegration = new Map<
    string,
    Pick<SharepointLookupFile, "id" | "name" | "path" | "integrationId">[]
  >();
  for (const file of files) {
    const group = filesByIntegration.get(file.integrationId) ?? [];
    group.push(file);
    filesByIntegration.set(file.integrationId, group);
  }
  return filesByIntegration;
};

async function importFiles(
  files: Pick<SharepointLookupFile, "id" | "name" | "path" | "integrationId">[],
  token: string,
  orgId: string,
  projectId: string,
  importFileOptions?: ImportFileOptions,
): Promise<void> {
  await authorizeUser(orgId);

  const integrations: MicrosoftIntegration[] =
    await getMicrosoftIntegrations(projectId);
  if (integrations.length === 0) {
    throw new NotFoundError("No Microsoft integrations found");
  }

  const filesByIntegration = groupFilesByIntegration(files);

  for (const [
    integrationId,
    integrationFiles,
  ] of filesByIntegration.entries()) {
    const descriptors: ExternalFileDescriptor[] = integrationFiles.map((f) => ({
      path: joinDestinationAndPath(importFileOptions?.destinationPath, f.path),
      name: f.name,
      id: f.id,
    }));

    const integration = integrations.find((i) => i.id === integrationId);
    if (!integration) {
      throw new NotFoundError("Microsoft integration not found");
    }

    // Consumer to download the file from the URL
    const downloadFile = async (
      descriptor: ExternalFileDescriptor,
    ): Promise<File> => {
      if (!descriptor.id) {
        throw new NotFoundError("Microsoft file not found");
      }

      const { downloadUrl, mimeType } = await getItemDownloadUrl(
        token,
        integration.siteId,
        integration.driveId,
        descriptor.id,
      );

      return downloadFileFromUrl({
        name: descriptor.name,
        downloadUrl,
        mimeType,
      });
    };

    await importExternalFilesToS3({
      orgId,
      projectId,
      files: descriptors,
      downloadFile,
      integrationOptions: {
        id: integrationId,
        type: "microsoft",
      },
    });
  }
}
