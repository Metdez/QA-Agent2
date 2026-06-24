"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useProjectDocuments } from "@/modules/DocumentManagement/queries/useProjectDocuments";
import { FolderNode, isFolder } from "@/utils/file-tree";
import { ChevronDown, ChevronLeft, Folder } from "lucide-react";
import { useTranslations } from "next-intl";
import { type MouseEvent, useState } from "react";

type SelectDestinationStepProps = {
  orgId: string;
  projectId: string;
  destinationPath: string | null;
  onDestinationChange: (path: string | null) => void;
  onBack: () => void;
};

type FolderNodeProps = {
  node: FolderNode<unknown>;
  depth: number;
  parentPath: string;
  destinationPath: string | null;
  onSelect: (path: string) => void;
};

const FolderRow = ({
  node,
  depth,
  parentPath,
  destinationPath,
  onSelect,
}: FolderNodeProps) => {
  const t = useTranslations("fileManager");
  const [open, setOpen] = useState(false);
  const fullPath = parentPath ? `${parentPath}/${node.name}` : node.name;
  const isSelected = destinationPath === fullPath;
  const hasSubfolders =
    node.children?.some((child) => isFolder(child)) ?? false;

  const handleToggle = (event: MouseEvent) => {
    event.stopPropagation();
    setOpen((prev) => !prev);
  };

  return (
    <div>
      <div
        className="flex w-full items-center gap-2 rounded-md py-0.5"
        style={{ paddingLeft: `${depth * 16}px` }}
      >
        {hasSubfolders ? (
          <button
            type="button"
            onClick={handleToggle}
            className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted/60"
            aria-expanded={open}
            title={open ? t("destinationCollapse") : t("destinationExpand")}
          >
            <ChevronDown
              className={cn(
                "h-4 w-4 transition-transform",
                !open && "-rotate-90",
              )}
            />
          </button>
        ) : (
          <span className="h-5 w-5 shrink-0" aria-hidden />
        )}
        <button
          type="button"
          onClick={() => onSelect(fullPath)}
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-muted/60",
            isSelected && "bg-muted",
          )}
        >
          <Folder className="h-4 w-4 shrink-0 text-blue-500" />
          <span className="truncate text-sm">{node.name}</span>
        </button>
      </div>
      {open &&
        node.children?.map((child) =>
          isFolder(child) ? (
            <FolderRow
              key={child.name}
              node={child}
              depth={depth + 1}
              parentPath={fullPath}
              destinationPath={destinationPath}
              onSelect={onSelect}
            />
          ) : null,
        )}
    </div>
  );
};

export const SelectDestinationStep: React.FC<SelectDestinationStepProps> = ({
  orgId,
  projectId,
  destinationPath,
  onDestinationChange,
  onBack,
}) => {
  const tFileManager = useTranslations("fileManager");
  const t = useTranslations();
  const {
    data: tree,
    isLoading,
    error,
  } = useProjectDocuments(orgId, projectId);

  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [pendingFolderPath, setPendingFolderPath] = useState<string | null>(
    destinationPath,
  );

  const hasFolders = tree?.some(isFolder) ?? false;

  const currentDestinationLabel =
    destinationPath && destinationPath.length > 0
      ? destinationPath
      : tFileManager("projectRootFolder");

  const handleSelectRoot = () => {
    setPendingFolderPath(null);
    onDestinationChange(null);
    setShowFolderPicker(false);
  };

  const handleConfirmFolder = () => {
    if (!pendingFolderPath) return;
    onDestinationChange(pendingFolderPath);
    setShowFolderPicker(false);
  };

  return (
    <>
      <div className="mb-1 flex items-center justify-between gap-2 -ml-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={onBack}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          {tFileManager("back")}
        </Button>
      </div>

      <div className="mb-1 space-y-1">
        <p className="text-sm font-medium">
          {tFileManager("selectDestinationInEnlaye")}
        </p>
        <p className="text-xs text-muted-foreground">
          {tFileManager("selectDestinationInEnlayeDescription")}
        </p>
      </div>

      <div className="mb-2 flex flex-col gap-1">
        <button
          type="button"
          onClick={handleSelectRoot}
          className={cn(
            "flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm hover:bg-muted/60",
            destinationPath === null && "border-primary bg-muted",
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Folder className="h-4 w-4 text-blue-500" />
            <span className="truncate">
              {tFileManager("projectRootFolder", {
                default: "Main project folder",
              })}
            </span>
          </div>
          <span className="ml-2 inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
            {tFileManager("destinationRecommendedTag")}
          </span>
        </button>
      </div>

      {hasFolders && (
        <div className="mt-3 space-y-2">
          {!showFolderPicker && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowFolderPicker(true)}
              className="self-start"
            >
              {tFileManager("destinationChooseOther")}
            </Button>
          )}

          {showFolderPicker && (
            <>
              <p className="text-xs font-medium text-muted-foreground">
                {tFileManager("destinationPickAnotherFolder")}
              </p>
              <div className="max-h-64 overflow-y-auto rounded-md border">
                {isLoading && (
                  <div className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground">
                    {t("loading")}
                  </div>
                )}
                {error && !isLoading && (
                  <div className="px-3 py-3 text-sm text-destructive">
                    {tFileManager("errorLoadingDestinationTree")}
                  </div>
                )}
                {!isLoading && !error && tree && (
                  <>
                    {!tree.some((node) => isFolder(node)) && (
                      <div className="px-3 py-3 text-sm text-muted-foreground">
                        {tFileManager("noFoldersInProject")}
                      </div>
                    )}
                    {tree.map(
                      (node) =>
                        isFolder(node) && (
                          <FolderRow
                            key={node.name}
                            node={node}
                            depth={0}
                            parentPath=""
                            destinationPath={pendingFolderPath}
                            onSelect={setPendingFolderPath}
                          />
                        ),
                    )}
                  </>
                )}
              </div>

              <div className="mt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFolderPicker(false)}
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleConfirmFolder}
                  disabled={!pendingFolderPath}
                >
                  {tFileManager("destinationUseThisFolder")}
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-1">
        <p className="text-xs font-medium text-muted-foreground">
          {tFileManager("currentDestination")}
        </p>
        <div className="inline-flex max-w-full items-center gap-2 rounded-md border bg-muted/60 px-3 py-1.5 text-xs">
          <Folder className="h-3.5 w-3.5 text-blue-500" />
          <span className="truncate">{currentDestinationLabel}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {tFileManager("filesWillAppearHereAfterImport")}
        </p>
      </div>
    </>
  );
};
