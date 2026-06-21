import { wait } from "@/utils/wait";
import type { AccFile } from "./documentTypes";
import { getFolderContents } from "./getFolderContents";

const DELAY_BETWEEN_TOP_FOLDERS_MS = 2000;
const MAX_DEPTH = 25;

export async function collectFilesRecursive(
  token: string,
  dmProjectId: string,
  folderId: string,
  currentPath: string = "",
  depth: number = 0,
): Promise<AccFile[]> {
  if (depth > MAX_DEPTH) return [];

  const { data } = await getFolderContents(token, dmProjectId, folderId);
  if (!data) return [];

  const files: AccFile[] = [];
  const subfolders: { id: string; path: string }[] = [];

  for (const item of data) {
    const name =
      item.attributes?.displayName ?? item.attributes?.name ?? item.id;
    const path = currentPath ? `${currentPath}/${name}` : name;

    if (item.type === "folders") {
      subfolders.push({ id: item.id, path });
    } else if (item.type === "items" || item.type?.includes("items")) {
      const versionId = item.relationships?.tip?.data?.id;
      if (!versionId) continue;
      files.push({
        id: item.id,
        versionId,
        name,
        path,
      });
    }
  }

  for (const { id: subFolderId, path: subPath } of subfolders) {
    const nested = await collectFilesRecursive(
      token,
      dmProjectId,
      subFolderId,
      subPath,
      depth + 1,
    );
    files.push(...nested);

    await wait(DELAY_BETWEEN_TOP_FOLDERS_MS);
  }

  return files;
}
