import { db } from "@/db";
import { microsoftIntegration } from "@/db/schema";
import { getSiteDrives } from "@/modules/microsoft/graph/getSiteDrives";
import { getMicrosoftToken } from "@/modules/microsoft/tokens/getMicrosoftToken";
import type { SharePointDrive } from "@/modules/microsoft/types";
import { eq } from "drizzle-orm";

export const resolveAccessibleMicrosoftIntegrationIds = async ({
  userId,
  projectId,
}: {
  userId: string;
  projectId: string;
}): Promise<readonly string[]> => {
  const accessToken = await getMicrosoftToken(userId);
  if (!accessToken) {
    return [];
  }

  const rows = await db
    .select({
      id: microsoftIntegration.id,
      siteId: microsoftIntegration.siteId,
      driveId: microsoftIntegration.driveId,
    })
    .from(microsoftIntegration)
    .where(eq(microsoftIntegration.projectId, projectId));

  const siteIds = [...new Set(rows.map((r) => r.siteId))];

  const driveIdsBySite = new Map(
    await Promise.all(
      siteIds.map(async (siteId): Promise<[string, Set<string>]> => {
        const drives = await getSiteDrives(accessToken, siteId).catch(
          (): SharePointDrive[] => [],
        );
        return [siteId, new Set(drives.map((d) => d.id))];
      }),
    ),
  );

  return rows
    .filter((row) => driveIdsBySite.get(row.siteId)?.has(row.driveId))
    .map((row) => row.id);
};
