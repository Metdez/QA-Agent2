import type { SharePointDriveItem } from "@/modules/microsoft/types";
import { fetchSharepoint } from "./fetchSharepoint";

/**
 * Get a single SharePoint drive item by ID and return its download URL and metadata.
 * Used when syncing selected files to S3 (download URL is short-lived).
 */
export async function getItemDownloadUrl(
  token: string,
  siteId: string,
  driveId: string,
  itemId: string,
): Promise<{
  downloadUrl: string;
  mimeType: string;
  size: number;
}> {
  const item = await fetchSharepoint<SharePointDriveItem>(
    `/sites/${siteId}/drives/${driveId}/items/${itemId}`,
    token,
  );

  const downloadUrl = item["@microsoft.graph.downloadUrl"];
  if (!downloadUrl) {
    throw new Error(`No download URL for item ${itemId}`);
  }

  return {
    downloadUrl,
    mimeType: item.file?.mimeType ?? "application/octet-stream",
    size: item.size ?? 0,
  };
}
