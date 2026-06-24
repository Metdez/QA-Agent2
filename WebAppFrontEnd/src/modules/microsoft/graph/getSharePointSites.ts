import type {
  SharePointSite,
  SharePointSitesResponse,
} from "@/modules/microsoft/types";
import { fetchSharepoint } from "./fetchSharepoint";

/**
 * Get all SharePoint sites accessible to the user.
 */
export async function getSharePointSites(
  token: string,
): Promise<SharePointSite[]> {
  const { value }: SharePointSitesResponse = await fetchSharepoint(
    "/sites?search=*",
    token,
  );
  return value;
}
