import { BuildAutomation } from "@/components/Automations/BuildAutomation";
import { getOrganizationById } from "@/db/queries";
import { buildOrgUrl } from "@/lib/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("automationsBuild")} | Enlaye` };
}

export default async function OrgAutomationsBuildPage(props: {
  params: Promise<{ org: string; automationId: string }>;
}) {
  const { org: orgId, automationId } = await props.params;

  const org = await getOrganizationById(orgId);
  if (!org) return notFound();

  return (
    <BuildAutomation
      org={org}
      automationId={automationId}
      backHref={buildOrgUrl(org.id, "/automations")}
    />
  );
}
