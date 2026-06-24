import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { isFolder, type FileNode, type TreeNode } from "@/utils/file-tree";

export { buildVersionIdMap };

const buildVersionIdMap = <T>(
  nodes: TreeNode<DocumentItem>[],
  getValue: (node: FileNode<DocumentItem>) => T,
): Map<string, T> => {
  const map = new Map<string, T>();

  const traverse = (currentNodes: TreeNode<DocumentItem>[]) => {
    for (const node of currentNodes) {
      if (isFolder(node)) {
        traverse(node.children);
        continue;
      }

      const value = getValue(node);
      for (const version of node.item.documentVersions) {
        map.set(version.documentVersionId, value);
      }
    }
  };

  traverse(nodes);
  return map;
};
