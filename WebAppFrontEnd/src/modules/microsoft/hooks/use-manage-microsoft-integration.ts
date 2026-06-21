import { deleteIntegration } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/[integrationId]/api";
import { createMicrosoftIntegration } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/microsoft/api";
import { MicrosoftIntegration } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/microsoft/route";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

function hasDuplicateIntegrations(
  integrations: Pick<MicrosoftIntegration, "siteId" | "driveId">[],
): boolean {
  const seen = new Set<string>();
  for (const i of integrations) {
    const key = `${i.siteId}:${i.driveId}`;
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}

export function useCreateMicrosoftIntegration(
  orgId: string,
  projectId: string,
) {
  const queryClient = useQueryClient();
  const t = useTranslations("integrations.microsoft");

  return useMutation({
    mutationFn: async (integration: Omit<MicrosoftIntegration, "id">) => {
      if (
        hasDuplicateIntegrations([
          { siteId: integration.siteId, driveId: integration.driveId },
        ])
      ) {
        throw new Error("Duplicate integrations");
      }

      return createMicrosoftIntegration(orgId, projectId, integration);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["microsoft-integrations", orgId, projectId],
      });
      toast.success(t("addedSuccessfully"));
    },
    onError: (error) => {
      if (
        error instanceof Error &&
        error.message === "Duplicate integrations"
      ) {
        toast.error(t("duplicateIntegrations"));
      } else {
        toast.error(t("addedFailed"));
      }
    },
  });
}

export function useDeleteIntegration(orgId: string, projectId: string) {
  const queryClient = useQueryClient();
  const t = useTranslations("integrations.microsoft");

  return useMutation({
    mutationFn: async (integrationId: string): Promise<void> => {
      await deleteIntegration(orgId, projectId, integrationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["microsoft-integrations", orgId, projectId],
      });
      toast.success(t("addedSuccessfully"));
    },
    onError: () => {
      toast.error(t("addedFailed"));
    },
  });
}
