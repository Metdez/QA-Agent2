import { db, getProjectById } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { NotFoundError } from "@/utils/api-errors";

export { getIntegrationLabels };

const getIntegrationLabels = async ({
  orgId,
  projectId,
}: {
  orgId: string;
  projectId: string;
}): Promise<Record<string, string>> => {
  await authorizeUser(orgId);

  const project = await getProjectById(orgId, projectId);
  if (!project) throw new NotFoundError("Project not found");

  const [autodeskIntegrations, microsoftIntegrations] = await Promise.all([
    db.query.autodeskIntegration.findMany({
      where: (table, { eq }) => eq(table.projectId, projectId),
    }),
    db.query.microsoftIntegration.findMany({
      where: (table, { eq }) => eq(table.projectId, projectId),
    }),
  ]);

  const labelsById: Record<string, string> = {};

  for (const integ of autodeskIntegrations) {
    const projectPart =
      integ.accProjectName ?? integ.accProjectId ?? "Unknown project";
    labelsById[integ.id] = `Autodesk • ${projectPart}`;
  }

  for (const integ of microsoftIntegrations) {
    const sitePart = integ.siteName ?? integ.siteId ?? "Unknown site";
    const drivePart = integ.driveName ?? integ.driveId ?? "Unknown drive";
    labelsById[integ.id] = `Microsoft SharePoint • ${sitePart} / ${drivePart}`;
  }

  return labelsById;
};
