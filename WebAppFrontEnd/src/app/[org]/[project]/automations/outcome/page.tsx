import { parseViewMode, VIEW_COOKIES } from "@/components/Automations/viewMode";
import { DocumentLayoutProvider } from "@/components/document-preview/document-preview-context";
import { getOrganizationById, getProjectById } from "@/db/queries";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AutomationsOutcomeSection } from "@/components/AutomationsJobs/AutomationsOutcomeSection";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("automate")} | Enlaye` };
}

export default async function AutomationsPage(props: {
  params: Promise<{ org: string; project: string }>;
}) {
  const { org, project: projectId } = await props.params;

  const cookieStore = await cookies();
  const [project, organization] = await Promise.all([
    getProjectById(org, projectId),
    getOrganizationById(org),
  ]);
  if (!project || !organization) return notFound();

  const outcomeViewMode = parseViewMode(
    cookieStore.get(VIEW_COOKIES.outcome)?.value,
  );

  return (
    <DocumentLayoutProvider orgId={project.orgId} projectId={project.id}>
      <AutomationsOutcomeSection
        project={project}
        organization={organization}
        showSearch
        defaultViewMode={outcomeViewMode}
        viewModeCookieName={VIEW_COOKIES.outcome}
      />
    </DocumentLayoutProvider>
  );
}
