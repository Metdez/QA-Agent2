import { db, Document } from "@/db";

export { prepareSourcesLabels };

const prepareSourcesLabels = async (documents: Document[]) => {
  // Preload integration metadata so we can build rich labels for tooltips.
  // Applying unique via Set to avoid duplicate integrations.
  const autodeskIntegrationIds = Array.from(
    new Set(
      documents
        .map((d) => d.autodeskIntegrationId)
        .filter((id): id is string => id !== null),
    ),
  );
  const microsoftIntegrationIds = Array.from(
    new Set(
      documents
        .map((d) => d.microsoftIntegrationId)
        .filter((id): id is string => id !== null),
    ),
  );

  const [autodeskIntegrations, microsoftIntegrations] = await Promise.all([
    autodeskIntegrationIds.length
      ? db.query.autodeskIntegration.findMany({
          where: (table, { inArray }) =>
            inArray(table.id, autodeskIntegrationIds),
        })
      : Promise.resolve([]),
    microsoftIntegrationIds.length
      ? db.query.microsoftIntegration.findMany({
          where: (table, { inArray }) =>
            inArray(table.id, microsoftIntegrationIds),
        })
      : Promise.resolve([]),
  ]);

  const autodeskSourcesLabels = new Map<string, string>();
  for (const integration of autodeskIntegrations) {
    const projectPart =
      integration.accProjectName ??
      integration.accProjectId ??
      "Unknown project";
    autodeskSourcesLabels.set(integration.id, `Autodesk • ${projectPart}`);
  }

  const microsoftSourcesLabels = new Map<string, string>();
  for (const integration of microsoftIntegrations) {
    const sitePart =
      integration.siteName ?? integration.siteId ?? "Unknown site";
    const drivePart =
      integration.driveName ?? integration.driveId ?? "Unknown drive";
    microsoftSourcesLabels.set(
      integration.id,
      `SharePoint • ${sitePart} / ${drivePart}`,
    );
  }

  return {
    autodeskSourcesLabels,
    microsoftSourcesLabels,
  };
};
