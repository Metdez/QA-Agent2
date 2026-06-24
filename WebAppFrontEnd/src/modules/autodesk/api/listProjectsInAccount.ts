import type { AccProject, AdminProjectsResponse } from "../types";
import { getAutodesk } from "./fetchAutodesk";

/**
 * Lists all projects in a given Autodesk Construction Cloud account.
 * Returns normalized AccProject objects.
 *
 * @param token OAuth access token
 * @param accountId Autodesk account ID
 * @returns Array of AccProject objects
 */
export async function listProjectsInAccount(
  token: string,
  accountId: string,
): Promise<AccProject[]> {
  const url = `/construction/admin/v1/accounts/${encodeURIComponent(
    accountId,
  )}/projects?limit=200`;

  const j = await getAutodesk<AdminProjectsResponse>(
    url,
    token,
    "application/json",
  );

  return j.results.map((p) => ({
    id: p.id,
    name: p.name,
    hubId: `b.${accountId}`, // synthetic hubId for consistency
    accountId,
    platform: p.platform,
  }));
}
