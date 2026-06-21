import { collectFilesRecursive } from "./collectFilesRecursive";
import type { AccFile } from "./documentTypes";
import { formatToDmProjectId } from "./documentTypes";
import { getTopFolders } from "./getTopFolders";

/**
 * Recursively collect all files from an ACC project (via hub + project ids).
 * @param token Autodesk token
 * @param hubId Autodesk hub id
 * @param accProjectId BIM360/ACC project id
 * @returns AccFile array
 */
export async function collectAutodeskFiles(
  token: string,
  hubId: string,
  accProjectId: string,
): Promise<AccFile[]> {
  const dmProjectId = formatToDmProjectId(accProjectId);
  const topFolderIds = await getTopFolders(token, hubId, dmProjectId);

  const files: AccFile[] = [];
  const folderPromises: Promise<AccFile[]>[] = topFolderIds.map((folderId) =>
    collectFilesRecursive(token, dmProjectId, folderId),
  );
  const nested = await Promise.all(folderPromises);
  for (const arr of nested) {
    files.push(...arr);
  }
  return files;
}
