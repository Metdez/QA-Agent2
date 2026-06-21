import { MicrosoftIntegration, SharepointLookupFile } from "../types";
import { getDriveContentRecursive } from "./getDriveContentRecursive";

/**
 * Collect all file download URLs from a SharePoint drive (recursively).
 * Returns only files (not folders) with their download URLs.
 */
export async function getDriveFiles(
  token: string,
  integration: MicrosoftIntegration,
  subFolder: string | null = null,
): Promise<SharepointLookupFile[]> {
  const { siteId, driveId } = integration;
  const allItems = await getDriveContentRecursive(
    token,
    siteId,
    driveId,
    subFolder,
  );

  const fileDownloads: SharepointLookupFile[] = allItems
    .filter((item) => item.file && item["@microsoft.graph.downloadUrl"])
    .map((item) => ({
      id: item.id,
      name: item.name,
      path: item.fullPath,
      downloadUrl: item["@microsoft.graph.downloadUrl"] ?? "",

      integrationId: integration.id,

      mimeType: item.file?.mimeType ?? "",
      size: item.size,
    }));

  return fileDownloads;
}
