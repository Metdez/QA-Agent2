import { AvailableAutomationsSection } from "@/components/Automations/AvailableAutomationsSection";
import { parseViewMode, VIEW_COOKIES } from "@/components/Automations/viewMode";
import { getOrganizationById, getProjectById } from "@/db/queries";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("automationsLibrary")} | Enlaye` };
}

export default async function AutomationsLibraryPage(props: {
  params: Promise<{ org: string; project: string }>;
}) {
  const { org: orgId, project: projectId } = await props.params;

  const cookieStore = await cookies();
  const [org, project] = await Promise.all([
    getOrganizationById(orgId),
    getProjectById(orgId, projectId),
  ]);

  if (!org || !project) return notFound();

  const viewMode = parseViewMode(cookieStore.get(VIEW_COOKIES.library)?.value);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-6">
      <AvailableAutomationsSection
        org={org}
        project={project}
        showSearch
        defaultViewMode={viewMode}
        viewModeCookieName={VIEW_COOKIES.library}
        pinnedPagination
      />
    </div>
  );
}
