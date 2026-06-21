import { AvailableAutomationsSection } from "@/components/Automations/AvailableAutomationsSection";
import { parseViewMode, VIEW_COOKIES } from "@/components/Automations/viewMode";
import { AutomationsOutcomeSection } from "@/components/AutomationsJobs/AutomationsOutcomeSection";
import { DocumentLayoutProvider } from "@/components/document-preview/document-preview-context";
import { getOrganizationById, getProjectById } from "@/db/queries";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("automate")} | Enlaye` };
}

export default async function AutomationsIndexPage(props: {
  params: Promise<{ org: string; project: string }>;
}) {
  const { org: orgId, project: projectId } = await props.params;

  const cookieStore = await cookies();
  const [org, project] = await Promise.all([
    getOrganizationById(orgId),
    getProjectById(orgId, projectId),
  ]);

  if (!org || !project) return notFound();

  // Dashboard defaults to the card (grid) layout; a saved cookie still wins.
  const availableViewMode = parseViewMode(
    cookieStore.get(VIEW_COOKIES.centerAvailable)?.value,
    "grid",
  );
  const outcomeViewMode = parseViewMode(
    cookieStore.get(VIEW_COOKIES.centerOutcome)?.value,
    "grid",
  );

  return (
    <DocumentLayoutProvider orgId={project.orgId} projectId={project.id}>
      <AutomationsOutcomeSection
        organization={org}
        project={project}
        showViewAll
        recent
        defaultViewMode={outcomeViewMode}
        viewModeCookieName={VIEW_COOKIES.centerOutcome}
        aboveContent={
          <AvailableAutomationsSection
            org={org}
            project={project}
            showViewAll
            showCreateButton
            recent
            defaultViewMode={availableViewMode}
            viewModeCookieName={VIEW_COOKIES.centerAvailable}
          />
        }
      />
    </DocumentLayoutProvider>
  );
}
