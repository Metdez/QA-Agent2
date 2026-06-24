"use client";

import { getIntegrationLabels } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/labels/api";
import { cn } from "@/lib/utils";
import { isFolder, TreeNode } from "@/utils/file-tree";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { FileRow } from "./FileRow";
import { FolderRow } from "./FolderRow";
import { getPrimaryVersionId } from "./fileTreeIds";
import { useFileTreeSelection } from "./useFileTreeSelection";

export interface FileTreeSelectorProps {
  files: TreeNode<DocumentItem>[] | undefined;
  isLoading?: boolean;
  error?: Error | null;
  onSelectionChange: (files: string[]) => void;
  selectedFiles: string[];
  disabledFiles?: string[];
  allowFilePreviews?: boolean;
  variant?: "dropdown" | "inline";
  className?: string;
  orgId?: string;
  projectId?: string;
  maxSelectableFiles?: number;
  onIsAllSelectedChange?: (isAllSelected: boolean) => void;
  supportsAllSelectedMode?: boolean;
  isAllSelected?: boolean;
}

export const FileTreeSelector: React.FC<FileTreeSelectorProps> = ({
  files,
  isLoading = false,
  error = null,
  onSelectionChange,
  selectedFiles,
  disabledFiles = [],
  allowFilePreviews = true,
  variant = "dropdown",
  className,
  orgId,
  projectId,
  maxSelectableFiles,
  onIsAllSelectedChange,
  supportsAllSelectedMode,
  isAllSelected,
}) => {
  const t = useTranslations();

  const { data: labelsById, isLoading: labelsLoading } = useQuery({
    queryKey: ["integrationLabels", orgId, projectId],
    queryFn: () => {
      if (!orgId || !projectId) {
        return Promise.reject(
          new Error("Integration labels require orgId and projectId"),
        );
      }
      return getIntegrationLabels(orgId, projectId);
    },
    select: (data) => data.labelsById,
    enabled: Boolean(orgId && projectId),
  });

  const {
    selectedFilesSet,
    isDisabled,
    toggleFile,
    toggleFolder,
    handleToggleSelectAll,
    selectAllCheckboxState,
    selectAllCheckboxDisabled,
    limitReached,
  } = useFileTreeSelection({
    files,
    selectedFiles,
    disabledFiles,
    onSelectionChange,
    maxSelectableFiles,
    onIsAllSelectedChange,
    supportsAllSelectedMode,
    isAllSelected,
  });

  const getSelectionText = () => {
    const count = selectedFilesSet.size;
    if (count === 0) return t("selectFiles");
    return t("filesSelected", { count });
  };

  const treeBody = (
    <>
      {isLoading && (
        <div className="flex w-full items-center gap-2 px-2">
          <Loader2 className="size-4 animate-spin" /> {t("loading")}
        </div>
      )}
      {error && <div className="w-full px-2 text-red-500">{error.message}</div>}
      {!isLoading && !error && (
        <>
          <div className="flex w-full items-center gap-2 px-2">
            <Checkbox
              checked={selectAllCheckboxState}
              disabled={selectAllCheckboxDisabled}
              onCheckedChange={(checked) => handleToggleSelectAll(checked)}
              className={cn(
                "size-4",
                !selectAllCheckboxDisabled && "cursor-pointer",
              )}
            />
            <span className="text-sm select-none">
              {selectAllCheckboxState === true
                ? t("deselectAll")
                : t("selectAll")}
            </span>
            {limitReached && maxSelectableFiles !== undefined && (
              <span className="text-muted-foreground ml-auto text-xs">
                {t("fileSelectionLimit", { count: maxSelectableFiles })}
              </span>
            )}
          </div>
          {files &&
            files.map((node) =>
              isFolder(node) ? (
                <FolderRow
                  key={node.name}
                  folder={node}
                  selectedFilesSet={selectedFilesSet}
                  toggleFolder={toggleFolder}
                  toggleFile={toggleFile}
                  isDisabled={isDisabled}
                  allowFilePreviews={allowFilePreviews}
                  labelsById={labelsById ?? {}}
                  labelsLoading={labelsLoading}
                />
              ) : (
                <FileRow
                  key={node.name}
                  node={node}
                  isChecked={selectedFilesSet.has(
                    getPrimaryVersionId(node) ?? "",
                  )}
                  toggleFile={toggleFile}
                  isDisabled={isDisabled}
                  allowFilePreviews={allowFilePreviews}
                  labelsById={labelsById ?? {}}
                  labelsLoading={labelsLoading}
                />
              ),
            )}
        </>
      )}
    </>
  );

  if (variant === "inline") {
    return (
      <div className={cn("flex flex-col gap-3", className)}>{treeBody}</div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="flex w-full min-w-0 justify-between hover:bg-gray-50"
        >
          <span className="min-w-0 truncate">{getSelectionText()}</span>
          <ChevronDown className="-mr-1 ml-2 h-5 w-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="flex max-h-96 w-[var(--radix-dropdown-menu-trigger-width)] min-w-0 flex-col gap-3 overflow-auto p-4">
        {treeBody}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
