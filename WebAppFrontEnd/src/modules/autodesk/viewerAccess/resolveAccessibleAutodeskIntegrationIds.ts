import { db } from "@/db";
import { autodeskIntegration } from "@/db/schema";
import { listProjects } from "@/modules/autodesk";
import { getAutodeskToken } from "@/modules/autodesk/tokens/getAutodeskToken";
import { eq } from "drizzle-orm";

export const resolveAccessibleAutodeskIntegrationIds = async ({
  userId,
  projectId,
}: {
  userId: string;
  projectId: string;
}): Promise<readonly string[]> => {
  const accessToken = await getAutodeskToken(userId);
  if (!accessToken) {
    return [];
  }

  const [projects, rows] = await Promise.all([
    listProjects(accessToken),
    db
      .select({
        id: autodeskIntegration.id,
        accProjectId: autodeskIntegration.accProjectId,
      })
      .from(autodeskIntegration)
      .where(eq(autodeskIntegration.projectId, projectId)),
  ]);

  const accessibleAccProjectIds = new Set(projects.map((p) => p.id));

  return rows
    .filter((row) => accessibleAccProjectIds.has(row.accProjectId))
    .map((row) => row.id);
};
