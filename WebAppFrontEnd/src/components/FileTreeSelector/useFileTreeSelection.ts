import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { getAllFilesInFolder } from "@/modules/document/getAllFilesInFolder";
import type { FileNode, FolderNode, TreeNode } from "@/utils/file-tree";
import { isFolder } from "@/utils/file-tree";
import { useCallback, useMemo } from "react";

import { getPrimaryVersionId } from "./fileTreeIds";

type SelectAllCheckboxState = boolean | "indeterminate";

/** Maps how many selectable items are selected to Radix checkbox `checked` state. */
export function getSelectAllCheckboxState(
  selectableCount: number,
  selectableSelectedCount: number,
): SelectAllCheckboxState {
  if (selectableCount === 0) return false;
  if (selectableSelectedCount === 0) return false;
  if (selectableSelectedCount === selectableCount) return true;

  return "indeterminate";
}

function checkIsDisabled(
  node: TreeNode<DocumentItem>,
  disabledFilesSet: Set<string>,
): boolean {
  return isFolder(node)
    ? node.children.every((child) => checkIsDisabled(child, disabledFilesSet))
    : disabledFilesSet.has(node.item.path) || !node.item.isReady;
}

type UseFileTreeSelectionArgs = {
  files: TreeNode<DocumentItem>[] | undefined;
  selectedFiles: string[];
  disabledFiles: string[];
  onSelectionChange: (next: string[]) => void;
  maxSelectableFiles?: number;
  onIsAllSelectedChange?: (isAllSelected: boolean) => void;
  supportsAllSelectedMode?: boolean;
  isAllSelected?: boolean;
};

export function useFileTreeSelection({
  files,
  selectedFiles,
  disabledFiles,
  onSelectionChange,
  maxSelectableFiles,
  onIsAllSelectedChange,
  supportsAllSelectedMode = false,
  isAllSelected = false,
}: UseFileTreeSelectionArgs) {
  const selectedFilesSet = useMemo(
    () => new Set(selectedFiles),
    [selectedFiles],
  );

  const disabledFilesSet = useMemo(
    () => new Set(disabledFiles),
    [disabledFiles],
  );

  const isDisabled = useCallback(
    (node: TreeNode<DocumentItem>) => checkIsDisabled(node, disabledFilesSet),
    [disabledFilesSet],
  );

  const allSelectableVersionIds = useMemo(
    () =>
      files
        ? files
            .flatMap((node) =>
              isFolder(node) ? getAllFilesInFolder(node) : [node],
            )
            .filter((node): node is FileNode<DocumentItem> => !isFolder(node))
            .filter((node) => !isDisabled(node))
            .map((node) => getPrimaryVersionId(node))
            .filter((id): id is string => Boolean(id))
        : [],
    [files, isDisabled],
  );

  // When isAllSelected (and index enabled), display all files as checked.
  const effectiveSelectedFilesSet = useMemo(
    () =>
      supportsAllSelectedMode && isAllSelected
        ? new Set(allSelectableVersionIds)
        : selectedFilesSet,
    [
      allSelectableVersionIds,
      supportsAllSelectedMode,
      isAllSelected,
      selectedFilesSet,
    ],
  );

  /**
   * Core selection logic. All toggle actions funnel through here.
   *
   * - Index enabled: if desired set covers all files OR exceeds the cap, collapse
   *   to "all selected" (index mode). Otherwise emit the explicit list.
   * - Index disabled: hard cap at maxSelectableFiles; over-cap actions are no-ops.
   */
  const applyDesiredSelection = useCallback(
    (desired: Set<string>) => {
      const total = allSelectableVersionIds.length;
      const coversAll =
        total > 0 && allSelectableVersionIds.every((id) => desired.has(id));
      const overCap =
        maxSelectableFiles !== undefined && desired.size > maxSelectableFiles;

      if (supportsAllSelectedMode) {
        if (coversAll || overCap) {
          onIsAllSelectedChange?.(true);
          onSelectionChange([]);
          return;
        }
        onIsAllSelectedChange?.(false);
        onSelectionChange(Array.from(desired));
        return;
      }

      // Index disabled: hard cap.
      if (overCap) return;
      onSelectionChange(Array.from(desired));
    },
    [
      allSelectableVersionIds,
      maxSelectableFiles,
      onIsAllSelectedChange,
      onSelectionChange,
      supportsAllSelectedMode,
    ],
  );

  const toggleFile = useCallback(
    (node: FileNode<DocumentItem>) => {
      if (isDisabled(node)) return;

      const primaryVersionId = getPrimaryVersionId(node);
      if (!primaryVersionId) return;

      const next = new Set(effectiveSelectedFilesSet);
      if (next.has(primaryVersionId)) {
        next.delete(primaryVersionId);
      } else {
        next.add(primaryVersionId);
      }
      applyDesiredSelection(next);
    },
    [applyDesiredSelection, effectiveSelectedFilesSet, isDisabled],
  );

  const toggleFolder = useCallback(
    (folder: FolderNode<DocumentItem>) => {
      const next = new Set(effectiveSelectedFilesSet);
      const folderContent = getAllFilesInFolder(folder).filter(
        (item) => !isDisabled(item),
      );

      const allFolderSelected = folderContent.every((item) => {
        if (!isFolder(item)) {
          const id = getPrimaryVersionId(item);
          return id ? effectiveSelectedFilesSet.has(id) : false;
        }
        return false;
      });

      folderContent.forEach((item) => {
        if (!isFolder(item)) {
          const id = getPrimaryVersionId(item);
          if (!id) return;
          if (allFolderSelected) {
            next.delete(id);
          } else {
            next.add(id);
          }
        }
      });

      applyDesiredSelection(next);
    },
    [applyDesiredSelection, effectiveSelectedFilesSet, isDisabled],
  );

  const handleToggleSelectAll = useCallback(
    (checked: boolean | "indeterminate") => {
      if (allSelectableVersionIds.length === 0) return;
      if (checked === true) {
        // If index disabled and total exceeds cap, fill up to cap.
        if (
          !supportsAllSelectedMode &&
          maxSelectableFiles !== undefined &&
          allSelectableVersionIds.length > maxSelectableFiles
        ) {
          const capped = new Set(
            allSelectableVersionIds.slice(0, maxSelectableFiles),
          );
          onSelectionChange(Array.from(capped));
          return;
        }
        applyDesiredSelection(new Set(allSelectableVersionIds));
      } else {
        onIsAllSelectedChange?.(false);
        onSelectionChange([]);
      }
    },
    [
      allSelectableVersionIds,
      applyDesiredSelection,
      maxSelectableFiles,
      onIsAllSelectedChange,
      onSelectionChange,
      supportsAllSelectedMode,
    ],
  );

  const selectableCount = allSelectableVersionIds.length;
  const selectableSelectedCount = allSelectableVersionIds.filter((id) =>
    effectiveSelectedFilesSet.has(id),
  ).length;

  const selectAllCheckboxState = getSelectAllCheckboxState(
    selectableCount,
    selectableSelectedCount,
  );

  const selectAllCheckboxDisabled = selectableCount === 0;

  /** True when the hard cap is reached and no more individual files can be added. */
  const limitReached =
    maxSelectableFiles !== undefined &&
    !isAllSelected &&
    effectiveSelectedFilesSet.size >= maxSelectableFiles;

  return {
    selectedFilesSet: effectiveSelectedFilesSet,
    isDisabled,
    toggleFile,
    toggleFolder,
    handleToggleSelectAll,
    selectAllCheckboxState,
    selectAllCheckboxDisabled,
    limitReached,
  };
}
