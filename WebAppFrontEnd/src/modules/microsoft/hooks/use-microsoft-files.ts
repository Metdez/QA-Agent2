import { getMicrosoftFiles } from "@/app/api/orgs/[orgId]/projects/[projectId]/document/microsoft/api";
import { flattenStatusByPath } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { MicrosoftIntegration } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/microsoft/route";
import { transformFilesToTree } from "@/modules/document/transformFilesToTree";
import { useProjectDocuments } from "@/modules/DocumentManagement/queries/useProjectDocuments";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { SharepointLookupFile } from "../types";

export { useMicrosoftFiles };

const useMicrosoftFiles = (
  orgId: string,
  projectId: string,
  microsoftIntegrations?: MicrosoftIntegration[],
  enabled = true,
) => {
  const hasIntegrations = (microsoftIntegrations?.length ?? 0) > 0;
  const projectDocuments = useProjectDocuments(orgId, projectId, {
    enabled: enabled && hasIntegrations,
  });

  const selectFiles = useCallback(
    (filesData: SharepointLookupFile[] | undefined) =>
      filesData && projectDocuments.data
        ? {
            files: transformFilesToTree(
              filesData.map((file) => ({
                key: file.id,
                path: file.path,
                size: file.size,
              })),
              {
                statusByPath: flattenStatusByPath(projectDocuments.data),
              },
            ),
            rawFiles: filesData,
          }
        : undefined,
    [projectDocuments.data],
  );

  const filesQuery = useQuery({
    queryKey: [
      "sharepoint-files",
      orgId,
      projectId,
      microsoftIntegrations?.map((integration) => integration.id).join(","),
    ],
    queryFn: async () => {
      const microsoft = await getMicrosoftFiles(orgId, projectId);
      return microsoft.files;
    },
    select: selectFiles,
    enabled: !!orgId && !!projectId && enabled && hasIntegrations,
  });

  const isLoading = filesQuery.isLoading || projectDocuments.isLoading;
  const isPending = filesQuery.isPending || projectDocuments.isPending;
  const error = filesQuery.error ?? projectDocuments.error;

  const data = filesQuery.data;

  return { data, isLoading, isPending, error };
};
