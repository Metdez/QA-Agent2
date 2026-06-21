import type { AccProject } from "../types";
import { hubIdToAccountId } from "../utils/hubIdToAccountId";
import { listHubs } from "./listHubs";
import { listProjectsInAccount } from "./listProjectsInAccount";

/**
 * Lists all projects available to the user across all organization hubs in ACC.
 * Fetches all hubs, filters organization hubs, and aggregates projects from each account.
 *
 * @param token access token
 * @returns Array of AccProject objects from all organization hubs
 */
export async function listProjects(token: string): Promise<AccProject[]> {
  const hubs = await listHubs(token);

  const projectsByHub = await Promise.all(
    hubs
      .filter((h) => typeof h.id === "string" && h.id.startsWith("b."))
      .map(async (hub) => {
        const accountId = hubIdToAccountId(hub.id);
        return listProjectsInAccount(token, accountId);
      }),
  );

  return projectsByHub.flat();
}
