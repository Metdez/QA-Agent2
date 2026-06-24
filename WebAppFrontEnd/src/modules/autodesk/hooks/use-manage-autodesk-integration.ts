import {
  deleteAutodeskIntegration,
  putAutodeskIntegration,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/autodesk/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function useManageAutodeskIntegration() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (vars: {
      projectId: string;
      orgId: string;
      accProjectId?: string;
      accHubId?: string;
      accProjectName?: string;
    }) => {
      if (vars.accProjectId && vars.accHubId) {
        return putAutodeskIntegration(
          vars.orgId,
          vars.projectId,
          vars.accProjectId,
          vars.accHubId,
          vars.accProjectName,
        );
      } else {
        return deleteAutodeskIntegration(vars.orgId, vars.projectId);
      }
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["autodesk-integrations", vars.orgId, vars.projectId],
      });
      queryClient.invalidateQueries({
        queryKey: ["autodesk-integrations-by-org", vars.orgId],
      });

      const message = vars.accProjectId
        ? "Projects linked successfully"
        : "Project unlinked successfully";
      toast.success(message);
    },
    onError: (_, vars) => {
      const message = vars.accProjectId
        ? "Failed to link projects"
        : "Failed to unlink project";
      toast.error(message);
    },
  });
}
