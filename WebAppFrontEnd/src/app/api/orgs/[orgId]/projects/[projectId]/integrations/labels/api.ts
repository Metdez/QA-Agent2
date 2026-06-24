import { request } from "@/lib/request";
import { GetIntegrationLabelsOutput } from "./route";

export { getIntegrationLabels };

const getIntegrationLabels = (orgId: string, projectId: string) =>
  request<GetIntegrationLabelsOutput>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/integrations/labels`,
  );
