import { getOrganizationById, getProjectById } from "@/db/queries";
import { isSingleProjectCompareFeatureEnabled } from "@/lib/featureFlags";
import { SingleProjectCompare } from "@/modules/compare/SingleProjectCompare";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("singleProjectCompare")} | Enlaye` };
}

const RiskAssistantInternalComparePage = async (props: {
  params: Promise<{ org: string; project: string }>;
}) => {
  const { org: orgId, project: projectId } = await props.params;
  const project = await getProjectById(orgId, projectId);
  if (!project) return notFound();

  const organization = await getOrganizationById(orgId);
  if (!organization) return notFound();
  if (!isSingleProjectCompareFeatureEnabled(organization)) return notFound();

  return <SingleProjectCompare project={project} />;
};

export default RiskAssistantInternalComparePage;
