import { getAutodeskFiles } from "@/app/api/orgs/[orgId]/projects/[projectId]/document/autodesk/api";
import { flattenStatusByPath } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import type { AccFile } from "@/modules/autodesk/api/documentTypes";
import { transformFilesToTree } from "@/modules/document/transformFilesToTree";
import { useProjectDocuments } from "@/modules/DocumentManagement/queries/useProjectDocuments";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";

export { useAutodeskFiles };

function useAutodeskFiles(orgId: string, projectId: string, enabled: boolean) {
  const projectDocuments = useProjectDocuments(orgId, projectId, { enabled });

  const selectFiles = useCallback(
    (filesData: AccFile[] | undefined) =>
      filesData && projectDocuments.data
        ? {
            files: transformFilesToTree(
              filesData.map((file) => ({
                key: file.id,
                path: file.path,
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
    queryKey: ["autodesk-document-files", orgId, projectId],
    queryFn: async () => {
      const autodesk = await getAutodeskFiles(orgId, projectId);
      return autodesk.files;
    },
    select: selectFiles,
    enabled: !!orgId && !!projectId && enabled,
  });

  const isLoading = filesQuery.isLoading || projectDocuments.isLoading;
  const isPending = filesQuery.isPending || projectDocuments.isPending;
  const error = filesQuery.error ?? projectDocuments.error;

  const data = filesQuery.data;

  return { data, isLoading, isPending, error };
}
