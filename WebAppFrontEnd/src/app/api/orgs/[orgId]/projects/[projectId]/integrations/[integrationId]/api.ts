import { request } from "@/lib/request";
import { DeleteIntegrationResponse } from "./route";

export { deleteIntegration };

const deleteIntegration = async (
  orgId: string,
  projectId: string,
  integrationId: string,
) =>
  request<DeleteIntegrationResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/integrations/${integrationId}`,
    { method: "DELETE" },
  );
