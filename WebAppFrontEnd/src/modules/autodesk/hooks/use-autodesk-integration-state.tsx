import { Project } from "@/db";
import { useAutodeskIntegration } from "@/modules/autodesk/hooks/use-autodesk-integrations";
import { useAutodeskProjectAccess } from "@/modules/autodesk/hooks/use-autodesk-project-access";
import {
  AutodeskSession,
  generateAuthUrl,
  isAccessTokenExpired,
  isRefreshTokenExpired,
} from "@/modules/autodesk/tokens/tokens-expiration";

export { useAutodeskIntegrationState };
export type { IntegrationState };

interface IntegrationState {
  status: "noColor" | "red" | "green";
  messageKey?: string;
  action?: () => void;
}

function useAutodeskIntegrationState(
  project?: Project,
  acc?: AutodeskSession,
): IntegrationState {
  const { data: projectIntegration } = useAutodeskIntegration(
    project?.orgId,
    project?.id,
  );
  const accProjectId =
    projectIntegration?.integration?.accProjectId ?? undefined;

  const { data: hasAccess, isLoading } = useAutodeskProjectAccess(
    accProjectId,
    project,
    acc,
  );

  if (isLoading) return { status: "noColor" };

  const initiateAuth = () => {
    const state = encodeURIComponent(
      window.location.pathname + window.location.search,
    );
    const authUrl = generateAuthUrl(state);
    window.location.href = authUrl;
  };

  if (!accProjectId) {
    return {
      status: "noColor",
    };
  }

  if (!acc) {
    return {
      status: "red",
      messageKey: "loginRequired",
      action: initiateAuth,
    };
  }

  if (isAccessTokenExpired(acc) || isRefreshTokenExpired(acc)) {
    return {
      status: "red",
      messageKey: "sessionExpired",
      action: initiateAuth,
    };
  }

  if (!hasAccess) {
    return {
      status: "red",
      messageKey: "projectAccessDenied",
    };
  }

  return {
    status: "green",
  };
}
