import type { StatusItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import type { AddedFileStatus } from "@/db/schema";
import type { TreeNode } from "@/utils/file-tree";
import { transformDocumentReferencesToTree } from "./transformDocumentReferencesToTree";

export type ExternalFileItem = {
  key: string;
  path: string;
  status?: AddedFileStatus;
  isReady?: boolean;
  size?: number;
  error?: string | null;
  awsJobId?: string | null;
};

export type TransformFilesToTreeOptions = {
  statusByPath?: Record<string, StatusItem>;
};

/**
 * Builds a tree of TreeNode<ExternalFileItem> from a flat list of files (e.g. ACC or SharePoint).
 * Maps each file to ExternalFileItem (with status from statusByPath), then delegates to transformDocumentReferencesToTree.
 */
export function transformFilesToTree(
  files: { key: string; path: string; size?: number }[],
  options: TransformFilesToTreeOptions,
): TreeNode<ExternalFileItem>[] {
  const { statusByPath } = options;

  const items: ExternalFileItem[] = [...files]
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((file) => {
      const statusInfo = statusByPath?.[file.path];

      const item: ExternalFileItem = {
        key: file.key,
        path: file.path,
        isReady:
          statusInfo?.status === "COMPLETE" || statusInfo?.status === undefined,
        status: statusInfo?.status,
      };

      const size = file.size;
      if (size !== undefined) item.size = size;

      return item;
    });

  return transformDocumentReferencesToTree(items);
}
