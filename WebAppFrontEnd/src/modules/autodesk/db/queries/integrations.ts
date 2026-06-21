import { db } from "@/db";
import { autodeskIntegration, project } from "@/db/schema";
import { and, eq, getTableColumns } from "drizzle-orm";

const getAutodeskIntegrationsByOrgId = async (orgId: string) =>
  await db
    .select(getTableColumns(autodeskIntegration))
    .from(autodeskIntegration)
    .innerJoin(project, eq(project.id, autodeskIntegration.projectId))
    .where(eq(project.orgId, orgId));

const findAutodeskIntegration = async (
  projectId: string,
  accProjectId?: string,
) =>
  await db.query.autodeskIntegration.findFirst({
    where: and(
      eq(autodeskIntegration.projectId, projectId),
      accProjectId
        ? eq(autodeskIntegration.accProjectId, accProjectId)
        : undefined,
    ),
  });

const insertAutodeskIntegration = async (
  projectId: string,
  accProjectId: string,
  accHubId: string,
  accProjectName: string,
) =>
  await db.insert(autodeskIntegration).values({
    projectId,
    accProjectId,
    accHubId,
    accProjectName,
  });

const deleteAutodeskIntegration = async (projectId: string) =>
  await db
    .delete(autodeskIntegration)
    .where(and(eq(autodeskIntegration.projectId, projectId)));

export {
  deleteAutodeskIntegration,
  findAutodeskIntegration,
  getAutodeskIntegrationsByOrgId,
  insertAutodeskIntegration,
};

export const replaceAutodeskIntegration = async ({
  projectId,
  accProjectId,
  accHubId,
  accProjectName,
}: {
  projectId: string;
  accProjectId: string;
  accHubId: string;
  accProjectName: string;
}) => {
  return await db.transaction(async (tx) => {
    await tx
      .delete(autodeskIntegration)
      .where(and(eq(autodeskIntegration.projectId, projectId)));

    const [integration] = await tx
      .insert(autodeskIntegration)
      .values({
        projectId,
        accProjectId,
        accHubId,
        accProjectName,
      })
      .returning();

    return integration;
  });
};
