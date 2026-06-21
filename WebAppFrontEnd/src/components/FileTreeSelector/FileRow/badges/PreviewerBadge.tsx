import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { useDocumentLayoutContext } from "@/components/document-preview/document-preview-context";
import type { FileNode } from "@/utils/file-tree";
import { Separator } from "@radix-ui/react-separator";
import { SquareArrowOutUpRight } from "lucide-react";

import { useSidebar } from "../../../ui/sidebar";

import { getPrimaryVersionId } from "../../fileTreeIds";

export type PreviewerBadgeProps = {
  node: FileNode<DocumentItem>;
};

export function PreviewerBadge({ node }: PreviewerBadgeProps) {
  const isMobile = useSidebar().isMobile;
  const { handleDocumentOpen, closeSidePanel, closeMainPanel } =
    useDocumentLayoutContext();

  return (
    <>
      <Separator
        orientation="vertical"
        className="h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-600"
      />
      <SquareArrowOutUpRight
        className="size-4 shrink-0 cursor-pointer"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          closeSidePanel();
          if (isMobile) closeMainPanel();
          handleDocumentOpen({
            documentId: node.item.documentVersions[0]?.documentId ?? "",
            versionId: getPrimaryVersionId(node) ?? "",
            fileName: node.name,
            incompatibleReason:
              node.item.status === "INCOMPATIBLE" ? node.item.error : undefined,
          });
        }}
      />
    </>
  );
}
