import { FolderNode, isFolder, TreeNode } from "@/utils/file-tree";

/**
 * Returns all files under the given folder, including all subfolders, using DFS (iterative).
 * @param folder - Root folder to start from.
 * @returns Array of all files.
 */
export function getAllFilesInFolder<T>(folder: FolderNode<T>): TreeNode<T>[] {
  const result: TreeNode<T>[] = [];
  const stack: TreeNode<T>[] = [folder];

  while (stack.length) {
    const current = stack.pop();
    if (!current) continue;
    if (isFolder(current)) {
      for (const child of current.children) stack.push(child);
    } else {
      result.push(current);
    }
  }

  return result;
}
