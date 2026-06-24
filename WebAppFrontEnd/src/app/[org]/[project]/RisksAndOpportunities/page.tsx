import { getOrganizationById, getProjectById } from "@/db/queries";
import { RisksAndOpportunities } from "@/modules/riskRegister/RisksAndOpportunities";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("riskRegister");
  return { title: `${t("title")} | Enlaye` };
}

const RisksAndOpportunitiesPage = async (props: {
  params: Promise<{ org: string; project: string }>;
}) => {
  const { org: orgId, project: projectId } = await props.params;
  const org = await getOrganizationById(orgId);
  if (!org) return notFound();

  const project = await getProjectById(orgId, projectId);
  if (!project) return notFound();

  return <RisksAndOpportunities />;
};
export default RisksAndOpportunitiesPage;
