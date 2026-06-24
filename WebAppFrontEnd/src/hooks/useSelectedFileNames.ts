import { getFileName } from "@/components/Chat/projectChat/SourcesPanel";
import { buildVersionIdMap } from "@/modules/document/buildVersionIdMap";
import { useProjectDocuments } from "@/modules/DocumentManagement/queries/useProjectDocuments";
import { useMemo } from "react";

export { useSelectedFileNames };

const useSelectedFileNames = (
  orgId: string,
  projectId: string,
  selectedFiles: string[],
): string[] => {
  const { data: projectDocuments } = useProjectDocuments(orgId, projectId);

  return useMemo(() => {
    const namesByVersionId = projectDocuments
      ? buildVersionIdMap(
          projectDocuments,
          (node) => getFileName(node.item.path) || node.name,
        )
      : new Map<string, string>();

    return selectedFiles.map(
      (versionId) => namesByVersionId.get(versionId) ?? versionId,
    );
  }, [selectedFiles, projectDocuments]);
};
