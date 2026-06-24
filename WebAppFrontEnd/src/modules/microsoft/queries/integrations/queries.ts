import { db } from "@/db";
import { microsoftIntegration } from "@/db/schema";
import { eq } from "drizzle-orm";

export const getMicrosoftIntegrations = async (projectId: string) =>
  await db
    .select({
      id: microsoftIntegration.id,
      siteId: microsoftIntegration.siteId,
      driveId: microsoftIntegration.driveId,
      siteName: microsoftIntegration.siteName,
      driveName: microsoftIntegration.driveName,
    })
    .from(microsoftIntegration)
    .where(eq(microsoftIntegration.projectId, projectId));
