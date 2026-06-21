import { getMicrosoftIntegrations } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/microsoft/api";
import {
  useQuery,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";

type MicrosoftIntegrationsResult = Awaited<
  ReturnType<typeof getMicrosoftIntegrations>
>;

export function useMicrosoftIntegrations<TData = MicrosoftIntegrationsResult>(
  orgId: string,
  projectId: string,
  options?: Omit<
    UseQueryOptions<MicrosoftIntegrationsResult, Error, TData>,
    "queryKey" | "queryFn"
  >,
): UseQueryResult<TData, Error> {
  return useQuery({
    queryKey: ["microsoft-integrations", orgId, projectId],
    queryFn: () => getMicrosoftIntegrations(orgId, projectId),
    ...options,
  });
}
