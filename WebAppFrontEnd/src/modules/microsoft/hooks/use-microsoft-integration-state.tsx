import { getMicrosoftIntegrations } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/microsoft/api";
import {
  generateAuthUrl,
  isAccessTokenExpired,
  isRefreshTokenExpired,
  MicrosoftSession,
} from "@/modules/microsoft/tokens/tokens";
import { useQuery } from "@tanstack/react-query";

export { useMicrosoftIntegrationState };
export type { IntegrationState };

interface IntegrationState {
  status: "noColor" | "red" | "green";
  messageKey?: string;
  action?: () => void;
}

function useMicrosoftIntegrationState(
  projectId?: string,
  orgId?: string,
  microsoftSession?: MicrosoftSession,
): IntegrationState {
  async function checkMicrosoftIntegrations(): Promise<boolean> {
    if (!orgId || !projectId) return false;
    const res = await getMicrosoftIntegrations(orgId, projectId);
    return res.integrations.length > 0;
  }

  const { data: hasIntegrations, isLoading } = useQuery({
    queryKey: ["microsoft-integrations-status", orgId, projectId],
    queryFn: checkMicrosoftIntegrations,
    enabled: !!orgId && !!projectId,
    refetchInterval: 5 * 60 * 1000,
  });

  if (isLoading) return { status: "noColor" };

  const initiateAuth = () => {
    const state = encodeURIComponent(
      window.location.pathname + window.location.search,
    );

    const authUrl = generateAuthUrl(state);
    window.location.href = authUrl;
  };

  if (!hasIntegrations) {
    return {
      status: "noColor",
    };
  }

  if (!microsoftSession) {
    return {
      status: "red",
      messageKey: "loginRequired",
      action: initiateAuth,
    };
  }

  if (
    isAccessTokenExpired(microsoftSession) ||
    isRefreshTokenExpired(microsoftSession)
  ) {
    return {
      status: "red",
      messageKey: "sessionExpired",
      action: initiateAuth,
    };
  }

  return {
    status: "green",
  };
}
