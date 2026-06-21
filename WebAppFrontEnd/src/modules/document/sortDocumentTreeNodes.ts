import { isFolder, type TreeNode } from "@/utils/file-tree";
import { naturalSort } from "@/utils/natural-compare";

export function sortDocumentTreeNodes<T>(nodes: TreeNode<T>[]): TreeNode<T>[] {
  return [...nodes]
    .sort((a, b) => {
      if (isFolder(a) && !isFolder(b)) return -1;
      if (!isFolder(a) && isFolder(b)) return 1;
      return naturalSort(a.name, b.name);
    })
    .map((node) =>
      isFolder(node)
        ? { ...node, children: sortDocumentTreeNodes(node.children) }
        : node,
    );
}
