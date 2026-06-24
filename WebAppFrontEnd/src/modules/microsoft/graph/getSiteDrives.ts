import type {
  SharePointDrive,
  SharePointDrivesResponse,
} from "@/modules/microsoft/types";
import { fetchSharepoint } from "./fetchSharepoint";

/**
 * Get all drives for a SharePoint site.
 */
export async function getSiteDrives(
  token: string,
  siteId: string,
): Promise<SharePointDrive[]> {
  const { value }: SharePointDrivesResponse = await fetchSharepoint(
    `/sites/${siteId}/drives`,
    token,
  );
  return value;
}
