import type { SharePointDriveItem } from "@/modules/microsoft/types";
import { getDriveContent } from "./getDriveContent";

interface DriveItemWithPath extends SharePointDriveItem {
  fullPath: string;
}

const MAX_DEPTH = 25;

/**
 * Recursively get all items from a SharePoint drive folder.
 * Returns items with their full path from root.
 */
export async function getDriveContentRecursive(
  token: string,
  siteId: string,
  driveId: string,
  subFolder: string | null = null,
  currentPath = "",
  depth = 0,
): Promise<DriveItemWithPath[]> {
  if (depth > MAX_DEPTH) {
    return [];
  }

  const items = await getDriveContent(token, siteId, driveId, subFolder);
  const allItems: DriveItemWithPath[] = [];
  const folderPromises: Promise<DriveItemWithPath[]>[] = [];

  for (const item of items) {
    const itemPath = currentPath ? `${currentPath}/${item.name}` : item.name;

    allItems.push({
      ...item,
      fullPath: itemPath,
    });

    if (item.folder) {
      folderPromises.push(
        getDriveContentRecursive(
          token,
          siteId,
          driveId,
          item.id,
          itemPath,
          depth + 1,
        ),
      );
    }
  }

  const nested = await Promise.all(folderPromises);
  for (const arr of nested) {
    allItems.push(...arr);
  }

  return allItems;
}
