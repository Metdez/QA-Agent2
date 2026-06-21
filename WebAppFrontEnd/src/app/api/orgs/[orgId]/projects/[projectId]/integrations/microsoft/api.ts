import { request } from "@/lib/request";
import type { MicrosoftIntegration } from "@/modules/microsoft/types";
import type {
  CreateMicrosoftIntegrationResponse,
  GetMicrosoftIntegrationsResponse,
} from "./route";

export { createMicrosoftIntegration, getMicrosoftIntegrations };

const createMicrosoftIntegration = async (
  orgId: string,
  projectId: string,
  integration: Omit<MicrosoftIntegration, "id">,
) =>
  request<CreateMicrosoftIntegrationResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/integrations/microsoft`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(integration),
    },
  );

const getMicrosoftIntegrations = async (orgId: string, projectId: string) =>
  request<GetMicrosoftIntegrationsResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/integrations/microsoft`,
  );
