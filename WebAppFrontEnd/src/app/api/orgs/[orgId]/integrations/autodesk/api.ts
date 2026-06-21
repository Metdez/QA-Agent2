import { request } from "@/lib/request";
import { GetAutodeskIntegrationsByOrgResponse } from "./route";

export { getAutodeskIntegrationsByOrg };

/**
 * Get the Autodesk integrations for an organization.
 * @param orgId - The organization ID.
 * @returns The Autodesk integrations.
 */
const getAutodeskIntegrationsByOrg = async (orgId: string) =>
  await request<GetAutodeskIntegrationsByOrgResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/integrations/autodesk`,
  );
