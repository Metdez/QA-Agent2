import { TreeNode } from "@/utils/file-tree";

export { transformDocumentReferencesToTree };
type BaseFlatItem = {
  path: string;
};

/**
 * Transforms a flat list of document references into a recursive tree structure.
 * @param basePath - An optional base path. If provided, only keys under this path will be included in the tree.
 *               The path should end with a slash (e.g., "folder1/"). If it does not, it will be normalized.
 * @returns A recursive tree structure of type T.
 */
const transformDocumentReferencesToTree = <Item extends BaseFlatItem>(
  items: Item[],
  basePath?: string,
): TreeNode<Item>[] => {
  const result: TreeNode<Item>[] = [];
  const nodeMap = new Map<string, TreeNode<Item>>();

  const normalizedPath =
    basePath && !basePath.endsWith("/") ? `${basePath}/` : basePath;
  const pathParts = normalizedPath
    ? normalizedPath.split("/").filter(Boolean)
    : [];

  for (const doc of items) {
    const isFolder = doc.path.endsWith("/");
    let parts = doc.path.split("/").filter(Boolean);

    if (pathParts.length && pathParts.every((p, i) => parts[i] === p)) {
      parts = parts.slice(pathParts.length);
    }

    let currentPath = normalizedPath ?? "";
    let parent: TreeNode<Item> | undefined;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) continue;
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      let node = nodeMap.get(currentPath);

      if (!node) {
        const isLastSegment = i === parts.length - 1;
        const isNodeFile = isLastSegment && !isFolder;

        const baseNode: TreeNode<Item> = {
          ...(isNodeFile ? { item: doc } : { children: [] }),
          name: part,
        };
        node = baseNode;
        nodeMap.set(currentPath, node);

        if (parent) {
          if (!("children" in parent))
            throw new Error("Parent children is undefined");
          parent.children.push(node);
        } else {
          result.push(node);
        }
      }

      parent = node;
    }
  }

  return result;
};
