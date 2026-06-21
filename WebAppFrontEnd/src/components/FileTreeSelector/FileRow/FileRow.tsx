import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { cn } from "@/lib/utils";
import { computeDocumentOrigins } from "@/modules/document/computeDocumentOrigins";
import type { FileNode } from "@/utils/file-tree";
import { Separator } from "@radix-ui/react-separator";
import { FileText, FileWarning, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { Checkbox } from "../../ui/checkbox";

import { IdenticalBadge } from "./badges/IdenticalBadge";
import { OriginBadge } from "./badges/OriginBadge";
import { PreviewerBadge } from "./badges/PreviewerBadge";

export type FileRowProps = {
  node: FileNode<DocumentItem>;
  isChecked: boolean;
  toggleFile: (file: FileNode<DocumentItem>) => void;
  isDisabled: (file: FileNode<DocumentItem>) => boolean;
  allowFilePreviews?: boolean;
  labelsById?: Record<string, string>;
  labelsLoading?: boolean;
};

export function FileRow({
  node,
  isChecked,
  toggleFile,
  isDisabled,
  allowFilePreviews,
  labelsById = {},
  labelsLoading = false,
}: FileRowProps) {
  const t = useTranslations();
  const { item: file } = node;

  const origins = useMemo(
    () =>
      computeDocumentOrigins(file.documentVersions, labelsById, {
        autodesk: t("integrations.autodesk.name"),
        microsoft: t("integrations.microsoft.name"),
      }),
    [file.documentVersions, labelsById, t],
  );

  const disabled = isDisabled(node);

  const status =
    file.status === "PROCESSING" ? (
      <div className="flex items-center gap-1">
        <Loader2 className="size-3 animate-spin text-yellow-500 dark:text-yellow-400" />
        <span className="text-xs text-yellow-600 dark:text-yellow-400">
          {t("fileManager.fileStatus.processing")}
        </span>
      </div>
    ) : file.status === "ERROR" ? (
      <div className="flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
        <FileWarning className="size-3" />
        <span className="text-xs text-red-600 dark:text-red-400">
          {t("fileManager.fileStatus.error")} - {file.error}
        </span>
      </div>
    ) : null;

  const hasTracing =
    origins.length > 0 || file.similarDocumentVersions.length > 0;

  return (
    <div
      onClick={() => toggleFile(node)}
      className="flex w-full items-center gap-2 pl-6"
    >
      <Checkbox
        checked={isChecked}
        disabled={disabled}
        className={cn("size-4", !disabled && "cursor-pointer")}
      />

      <FileText className="size-4 flex-shrink-0 text-slate-500" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 w-full items-center gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className={`text-sm ${disabled ? "text-gray-400" : ""}`}>
              {node.name}
            </span>
            <span className="text-xs text-gray-400">
              {file.size ? `(${(file.size / 1024).toFixed(1)} KB)` : ""}
            </span>
          </div>
          {hasTracing && (
            <div
              className="flex shrink-0 flex-wrap items-center justify-end gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <OriginBadge origins={origins} labelsLoading={labelsLoading} />
              {origins.length > 0 &&
                file.similarDocumentVersions.length > 0 && (
                  <Separator className="h-4 w-px bg-slate-200 dark:bg-slate-600" />
                )}
              <IdenticalBadge
                similarDocumentVersions={file.similarDocumentVersions}
              />
            </div>
          )}
          {allowFilePreviews && <PreviewerBadge node={node} />}
        </div>
        <div>{status}</div>
      </div>

      {disabled && file.status === "COMPLETE" && (
        <span className="text-xs text-amber-600">
          {t("selectedInOtherProject")}
        </span>
      )}
    </div>
  );
}
