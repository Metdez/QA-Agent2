export { isFolder };
export type { FileNode, FolderNode, TreeNode };

type BaseNode = { name: string };

type FolderNode<Item> = BaseNode & { children: TreeNode<Item>[] };
type FileNode<Item> = BaseNode & { item: Item };

type TreeNode<Item> = FolderNode<Item> | FileNode<Item>;

const isFolder = <T>(node: TreeNode<T>): node is FolderNode<T> =>
  "children" in node;
