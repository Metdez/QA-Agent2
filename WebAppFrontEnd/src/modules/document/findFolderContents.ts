import { FolderNode, isFolder, TreeNode } from "@/utils/file-tree";

/**
 * Finds the contents of a specific folder in a tree structure based on the given path.
 * @param tree - The tree structure of files.
 * @param path - The path to the folder whose contents are to be retrieved.
 *               The path should end with a slash (e.g., "folder1/").
 * @returns An array of T objects representing the contents of the folder, or an empty array if the folder is not found.
 */
export function findFolderContents<T>(
  tree: TreeNode<T>[],
  path: string,
): TreeNode<T>[] {
  const normalizedPath = path.endsWith("/") ? path : `${path}/`;
  const pathParts = normalizedPath.split("/").filter(Boolean);

  let currentLevel = tree;

  for (const part of pathParts) {
    const folder = currentLevel.find(
      (node): node is FolderNode<T> => node.name === part && isFolder(node),
    );
    if (!folder) return [];
    currentLevel = folder.children;
  }

  return currentLevel;
}
