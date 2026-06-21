import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { cn } from "@/lib/utils";
import { getAllFilesInFolder } from "@/modules/document/getAllFilesInFolder";
import type { FileNode, FolderNode, TreeNode } from "@/utils/file-tree";
import { isFolder } from "@/utils/file-tree";
import { ChevronRight, FolderClosedIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Collapsible, CollapsibleContent } from "../ui/collapsible";

import { FileRow } from "./FileRow";
import { getPrimaryVersionId } from "./fileTreeIds";

export type FolderRowProps = {
  folder: FolderNode<DocumentItem>;
  selectedFilesSet: Set<string>;
  toggleFolder: (folder: FolderNode<DocumentItem>) => void;
  toggleFile: (file: FileNode<DocumentItem>) => void;
  isDisabled: (node: TreeNode<DocumentItem>) => boolean;
  allowFilePreviews?: boolean;
  labelsById: Record<string, string>;
  labelsLoading: boolean;
};

export function FolderRow({
  folder,
  selectedFilesSet,
  toggleFolder,
  toggleFile,
  isDisabled,
  allowFilePreviews,
  labelsById,
  labelsLoading,
}: FolderRowProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const t = useTranslations();

  const allFiles = useMemo(() => getAllFilesInFolder(folder), [folder]);

  const isFolderDisabled = useMemo(
    () => allFiles.every(isDisabled),
    [allFiles, isDisabled],
  );

  const folderSelectionState = useMemo((): true | false | "indeterminate" => {
    const selectableFiles = allFiles.filter((file) => !isDisabled(file));
    if (selectableFiles.length === 0) return false;

    const selectedCount = selectableFiles.filter((file) => {
      if (!isFolder(file)) {
        const id = getPrimaryVersionId(file);
        return id ? selectedFilesSet.has(id) : false;
      }
      return false;
    }).length;

    if (selectedCount === 0) return false;
    if (selectedCount === selectableFiles.length) return true;
    return "indeterminate";
  }, [allFiles, isDisabled, selectedFilesSet]);

  return (
    <Collapsible className="w-full" open={isExpanded}>
      <div className="flex items-center gap-2 rounded-md py-0.5">
        <Button
          type="button"
          tabIndex={-1}
          aria-label="Expand/collapse folder"
          variant="ghost"
          size="icon"
          className="size-4"
          onClick={() => setIsExpanded((prev) => !prev)}
        >
          <ChevronRight
            className={cn(
              "text-muted-foreground size-5 transition-transform",
              isExpanded ? "rotate-90" : "",
            )}
          />
        </Button>

        <Checkbox
          checked={folderSelectionState}
          disabled={isFolderDisabled}
          onClick={() => toggleFolder(folder)}
          className={cn("size-4", !isFolderDisabled && "cursor-pointer")}
        />
        <FolderClosedIcon className="h-4 w-4 flex-shrink-0 fill-slate-400 text-slate-500" />
        <span className="truncate text-sm select-none">{folder.name}</span>
        <span className="text-muted-foreground text-xs">
          ({allFiles.length} {t("files")})
        </span>
      </div>
      <CollapsibleContent className="pt-3 pl-4">
        <div className="flex w-full flex-col gap-3">
          {folder.children.map((node) =>
            isFolder(node) ? (
              <FolderRow
                key={node.name}
                folder={node}
                selectedFilesSet={selectedFilesSet}
                toggleFolder={toggleFolder}
                toggleFile={toggleFile}
                isDisabled={isDisabled}
                allowFilePreviews={allowFilePreviews}
                labelsById={labelsById}
                labelsLoading={labelsLoading}
              />
            ) : (
              <FileRow
                key={node.name}
                node={node}
                isDisabled={isDisabled}
                isChecked={selectedFilesSet.has(
                  getPrimaryVersionId(node) ?? "",
                )}
                toggleFile={toggleFile}
                allowFilePreviews={allowFilePreviews}
                labelsById={labelsById}
                labelsLoading={labelsLoading}
              />
            ),
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
