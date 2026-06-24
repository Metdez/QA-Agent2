import { ProjectDetailsSection } from "@/components/ProjectHome/ProjectDetailsSection";
import ProjectToolCards from "@/components/ProjectHome/ProjectToolsCards";
import TopSection from "@/components/ProjectHome/TopSection";
import { getOrganizationById, getProjectById } from "@/db/queries";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sidebar");
  return { title: `${t("projectHome")} | Enlaye` };
}

const Page = async (props: {
  params: Promise<{ org: string; project: string }>;
}) => {
  const { org: orgId, project: projectId } = await props.params;
  const org = await getOrganizationById(orgId);
  if (!org) return notFound();

  const project = await getProjectById(orgId, projectId);
  if (!project) return notFound();

  return (
    <div className="flex flex-col gap-6 px-8 pt-4 pb-8">
      <TopSection project={project} />

      <ProjectDetailsSection project={project} />

      <div className="flex flex-1 flex-col justify-center md:flex-row">
        <ProjectToolCards org={org} projectId={projectId} />
      </div>
    </div>
  );
};
export default Page;
