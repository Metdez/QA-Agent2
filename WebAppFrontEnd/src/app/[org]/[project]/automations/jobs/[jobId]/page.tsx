import { AutomationJobDetailView } from "@/components/AutomationsJobs/AutomationJobDetailView";
import { DocumentLayoutProvider } from "@/components/document-preview/document-preview-context";
import { getOrganizationById, getProjectById } from "@/db/queries";
import { buildProjectUrl } from "@/lib/navigation";
import { getAutomationJobById } from "@/modules/automationsJobs/getAutomationJobById";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("automate")} | Enlaye` };
}

export default async function AutomationJobDetailPage(props: {
  params: Promise<{ org: string; project: string; jobId: string }>;
}) {
  const { org: orgId, project: projectId, jobId } = await props.params;

  const [organization, project] = await Promise.all([
    getOrganizationById(orgId),
    getProjectById(orgId, projectId),
  ]);

  if (!organization || !project) return notFound();

  const jobDetail = await getAutomationJobById({
    orgId,
    projectId,
    jobId,
  }).catch(() => null);
  if (!jobDetail) return notFound();

  const backHref = buildProjectUrl({
    orgId: organization.id,
    projectId: project.id,
    path: "/automations/outcome",
  });

  return (
    <DocumentLayoutProvider orgId={project.orgId} projectId={project.id}>
      <AutomationJobDetailView
        job={{
          id: jobDetail.id,
          automationId: jobDetail.automationId,
          title: jobDetail.automationTitle,
          type: jobDetail.automationType,
          status: jobDetail.status,
          createdAt: jobDetail.createdAt.toISOString(),
          updatedAt: jobDetail.updatedAt.toISOString(),
          selectedFiles: jobDetail.selectedFiles,
          ranBy: jobDetail.ranBy,
          automationTitle: jobDetail.automationTitle,
          automationType: jobDetail.automationType,
          automationDescription: jobDetail.automationDescription,
        }}
        organization={organization}
        project={project}
        backHref={backHref}
      />
    </DocumentLayoutProvider>
  );
}
