import { RunAutomation } from "@/components/Automations/RunAutomation";
import { getOrganizationById, getProjectById } from "@/db/queries";
import { buildProjectUrl } from "@/lib/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("automate")} | Enlaye` };
}

export default async function AutomationsRunPage(props: {
  params: Promise<{ org: string; project: string; automationId: string }>;
}) {
  const { org: orgId, project: projectId, automationId } = await props.params;

  const [org, project] = await Promise.all([
    getOrganizationById(orgId),
    getProjectById(orgId, projectId),
  ]);

  if (!org || !project) return notFound();

  return (
    <RunAutomation
      org={org}
      project={project}
      automationId={automationId}
      backHref={buildProjectUrl({
        orgId: org.id,
        projectId: project.id,
        path: "/automations",
      })}
    />
  );
}
