import { getAutodeskIntegrationsByOrg } from "@/app/api/orgs/[orgId]/integrations/autodesk/api";
import { getAutodeskIntegration } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/autodesk/api";
import { useQuery } from "@tanstack/react-query";

export function useAutodeskIntegration(orgId?: string, projectId?: string) {
  return useQuery({
    queryKey: ["autodesk-integrations", orgId, projectId],
    queryFn: () => {
      if (!orgId || !projectId) throw new Error("orgId and projectId required");
      return getAutodeskIntegration(orgId, projectId);
    },
    enabled: !!orgId && !!projectId,
  });
}

export function useAutodeskIntegrationsByOrg(orgId: string) {
  return useQuery({
    queryKey: ["autodesk-integrations-by-org", orgId],
    queryFn: () => getAutodeskIntegrationsByOrg(orgId),
  });
}
