import { getDriveFiles } from "@/modules/microsoft/graph";
import { getMicrosoftIntegrations } from "@/modules/microsoft/queries/integrations/queries";
import { SharepointLookupFile } from "../types";

/**
 * List all file download infos for a project across its Microsoft (SharePoint) integrations.
 * Each integration (site + drive) is queried from root; results are flattened.
 */
export async function getProjectMicrosoftFiles(
  token: string,
  projectId: string,
): Promise<SharepointLookupFile[]> {
  const integrations = await getMicrosoftIntegrations(projectId);
  if (integrations.length === 0) {
    return [];
  }

  const promises: Promise<SharepointLookupFile[]>[] = [];
  for (const integration of integrations) {
    promises.push(getDriveFiles(token, integration));
  }

  const filesPerIntegration = await Promise.all(promises);
  return filesPerIntegration.flat();
}
