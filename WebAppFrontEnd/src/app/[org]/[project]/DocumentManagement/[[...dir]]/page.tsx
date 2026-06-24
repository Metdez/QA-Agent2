import { db, getAutodeskSession, getProjectById } from "@/db";
import { autodeskIntegration, microsoftIntegration } from "@/db/schema";
import { authorizeUser } from "@/lib/auth";
import { isDeveloperModeEnabled } from "@/lib/developer-mode/server";
import { DocumentManager } from "@/modules/DocumentManagement/DocumentManager";
import { getMicrosoftSession } from "@/modules/microsoft/queries/sessions/queries";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("projectDocuments")} | Enlaye` };
}

export default async function DocumentManagementPage(args: {
  params: Promise<{ org: string; project: string; dir?: string[] }>;
}) {
  const { org: orgId, project: projectId, dir } = await args.params;
  const project = await getProjectById(orgId, projectId);
  if (!project) throw new Error("Project not found");

  const { org, userId } = await authorizeUser(orgId);
  const [
    autodeskSession,
    microsoftSession,
    autodeskIntegrationExists,
    microsoftIntegrationExists,
  ] = await Promise.all([
    getAutodeskSession(userId),
    getMicrosoftSession(userId),
    db.query.autodeskIntegration.findFirst({
      where: eq(autodeskIntegration.projectId, projectId),
      columns: { id: true },
    }),
    db.query.microsoftIntegration.findFirst({
      where: eq(microsoftIntegration.projectId, projectId),
      columns: { id: true },
    }),
  ]);

  const currentPath = dir?.map(decodeURIComponent) ?? [];
  const isDeveloperMode = await isDeveloperModeEnabled();

  return (
    <DocumentManager
      org={org}
      userSessions={{
        autodesk: !!autodeskSession,
        microsoft: !!microsoftSession,
      }}
      projectIntegrations={{
        autodesk: !!autodeskIntegrationExists,
        microsoft: !!microsoftIntegrationExists,
      }}
      project={{
        id: project.id,
        name: project.name,
      }}
      currentPath={currentPath}
      developerMode={isDeveloperMode || undefined}
    />
  );
}
