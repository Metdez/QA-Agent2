import type {
  SharePointDriveItem,
  SharePointDriveItemsResponse,
} from "@/modules/microsoft/types";
import { fetchSharepoint } from "./fetchSharepoint";

/**
 * Get content (items) from a SharePoint drive folder.
 * @param subFolder - Item ID of the folder, or null for root
 */
export async function getDriveContent(
  token: string,
  siteId: string,
  driveId: string,
  subFolder: string | null,
): Promise<SharePointDriveItem[]> {
  const endpoint = subFolder
    ? `/sites/${siteId}/drives/${driveId}/items/${subFolder}/children`
    : `/sites/${siteId}/drives/${driveId}/root/children`;

  const { value }: SharePointDriveItemsResponse = await fetchSharepoint(
    endpoint,
    token,
  );
  return value;
}
