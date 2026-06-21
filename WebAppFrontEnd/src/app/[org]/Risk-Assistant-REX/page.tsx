import RiskAssistantREX from "@/components/Chat/pastProjectSearch/RiskAssistantREX";
import { getOrganizationById } from "@/db/queries";
import { isPastProjectsSearchFeatureEnabled } from "@/lib/featureFlags";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("pastProjectsSearch")} | Enlaye` };
}

export default async function RiskAssistantREXPage(props: {
  params: Promise<{ org: string }>;
}) {
  const { org: orgId } = await props.params;
  const org = await getOrganizationById(orgId);
  if (!org) return notFound();
  if (!isPastProjectsSearchFeatureEnabled(org)) return notFound();

  return <RiskAssistantREX org={org.name} />;
}
