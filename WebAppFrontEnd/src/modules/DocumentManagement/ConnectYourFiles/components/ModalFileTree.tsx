"use client";

import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { FileTreeSelector } from "@/components/FileTreeSelector";
import { cn } from "@/lib/utils";
import { sortDocumentTreeNodes } from "@/modules/document/sortDocumentTreeNodes";
import { SourceKind } from "@/modules/document/DocumentTree/types";
import type { ExternalFileItem } from "@/modules/document/transformFilesToTree";
import type { FileNode, FolderNode, TreeNode } from "@/utils/file-tree";
import { isFolder } from "@/utils/file-tree";
import { useMemo } from "react";

export type ModalFileTreeProps = {
  files: TreeNode<ExternalFileItem>[];
  selectedKeys: string[];
  onSelectionChange: (keys: string[]) => void;
  className?: string;
};

function externalFileItemToDocumentItem(item: ExternalFileItem): DocumentItem {
  return {
    path: item.path,
    size: item.size ?? 0,
    status: item.status ?? "UPLOADING",
    isReady: item.isReady ?? true,
    error: item.error ?? undefined,
    createdAt: new Date(0).toISOString(),
    awsJobId: item.awsJobId ?? undefined,
    documentVersions: [
      {
        documentVersionId: item.key,
        documentId: item.key,
        origin: { kind: SourceKind.ENLAYE },
      },
    ],
    similarDocumentVersions: [],
  };
}

function mapExternalTreeToDocumentTree(
  nodes: TreeNode<ExternalFileItem>[],
): TreeNode<DocumentItem>[] {
  return nodes.map((node) => {
    if (isFolder(node)) {
      return {
        name: node.name,
        children: mapExternalTreeToDocumentTree(node.children),
      } satisfies FolderNode<DocumentItem>;
    }
    return {
      name: node.name,
      item: externalFileItemToDocumentItem(node.item),
    } satisfies FileNode<DocumentItem>;
  });
}

export function ModalFileTree({
  files,
  selectedKeys,
  onSelectionChange,
  className,
}: ModalFileTreeProps) {
  const documentTree = useMemo(
    () => sortDocumentTreeNodes(mapExternalTreeToDocumentTree(files)),
    [files],
  );

  return (
    <FileTreeSelector
      variant="inline"
      className={cn(
        "max-h-64 overflow-y-auto rounded-md border p-2",
        className,
      )}
      files={documentTree}
      isLoading={false}
      error={null}
      selectedFiles={selectedKeys}
      onSelectionChange={onSelectionChange}
      allowFilePreviews={false}
    />
  );
}
