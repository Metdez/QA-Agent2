import type { HubAttributes, JsonApiResource } from "../types";
import { getAutodesk } from "./fetchAutodesk";

/**
 * Lists all hubs available for the user in Autodesk Platform Services.
 * Returns raw hub resources.
 *
 * @param token OAuth access token
 * @returns Array of raw hub resources
 */
export async function listHubs(token: string) {
  const j = await getAutodesk<{ data?: JsonApiResource<HubAttributes>[] }>(
    "/project/v1/hubs",
    token,
    "application/vnd.api+json",
  );
  return j.data ?? [];
}
