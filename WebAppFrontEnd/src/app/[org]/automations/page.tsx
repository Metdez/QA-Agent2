import { AvailableAutomationsSection } from "@/components/Automations/AvailableAutomationsSection";
import { parseViewMode, VIEW_COOKIES } from "@/components/Automations/viewMode";
import { getOrganizationById } from "@/db/queries";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("automate")} | Enlaye` };
}

export default async function AutomationsPage(props: {
  params: Promise<{ org: string }>;
}) {
  const { org: orgId } = await props.params;

  const cookieStore = await cookies();
  const org = await getOrganizationById(orgId);

  if (!org) return notFound();

  const viewMode = parseViewMode(cookieStore.get(VIEW_COOKIES.library)?.value);

  return (
    <div className="flex min-h-0 flex-1 flex-col p-6">
      <AvailableAutomationsSection
        org={org}
        showSearch
        showCreateButton
        defaultViewMode={viewMode}
        viewModeCookieName={VIEW_COOKIES.library}
        pinnedPagination
      />
    </div>
  );
}
