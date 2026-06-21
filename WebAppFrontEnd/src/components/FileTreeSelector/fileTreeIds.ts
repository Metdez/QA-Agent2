import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import type { FileNode } from "@/utils/file-tree";

export function getPrimaryVersionId(
  node: FileNode<DocumentItem>,
): string | undefined {
  return node.item.documentVersions[0]?.documentVersionId;
}
