"use client";

import { FileTreeSelector } from "@/components/FileTreeSelector";
import type { AddedFileStatus } from "@/db";
import type { SourceKind } from "@/modules/document/DocumentTree/types";
import { useProjectDocuments } from "@/modules/DocumentManagement/queries/useProjectDocuments";

export const MAX_INDIVIDUAL_FILES = 1_500;

export type ProjectFileTreeSelectorProps = {
  orgId: string;
  projectId: string;
  onSelectionChange: (files: string[]) => void;
  selectedFiles: string[];
  disabledFiles?: string[];
  allowFilePreviews?: boolean;
  variant?: "dropdown" | "inline";
  status?: AddedFileStatus;
  source?: SourceKind;
  query?: string;
  enabled?: boolean;
  supportsAllSelectedMode?: boolean;
  onIsAllSelectedChange?: (isAllSelected: boolean) => void;
  isAllSelected?: boolean;
};

export const ProjectFileTreeSelector: React.FC<
  ProjectFileTreeSelectorProps
> = ({
  orgId,
  projectId,
  onSelectionChange,
  selectedFiles,
  disabledFiles,
  allowFilePreviews,
  variant,
  status,
  source,
  query,
  enabled = true,
  supportsAllSelectedMode = false,
  onIsAllSelectedChange,
  isAllSelected,
}) => {
  const projectDocuments = useProjectDocuments(orgId, projectId, {
    status,
    source,
    query,
    enabled,
  });

  return (
    <FileTreeSelector
      orgId={orgId}
      projectId={projectId}
      files={projectDocuments.data}
      isLoading={projectDocuments.isLoading}
      error={projectDocuments.error}
      onSelectionChange={onSelectionChange}
      selectedFiles={selectedFiles}
      disabledFiles={disabledFiles}
      allowFilePreviews={allowFilePreviews}
      variant={variant}
      maxSelectableFiles={MAX_INDIVIDUAL_FILES}
      supportsAllSelectedMode={supportsAllSelectedMode}
      onIsAllSelectedChange={onIsAllSelectedChange}
      isAllSelected={isAllSelected}
    />
  );
};
