import { RiskAssistantProcedures } from "@/components/Chat/procedureAssistant/RiskAssistantProcedures";
import { getOrganizationById } from "@/db/queries";
import { isProcedureAssistantFeatureEnabled } from "@/lib/featureFlags";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("procedureAssistant")} | Enlaye` };
}

export default async function RiskAssistantProceduresPage(props: {
  params: Promise<{ org: string }>;
}) {
  const { org: orgId } = await props.params;
  const org = await getOrganizationById(orgId);
  if (!org) return notFound();
  if (!isProcedureAssistantFeatureEnabled(org)) return notFound();

  return <RiskAssistantProcedures org={org.name} />;
}
