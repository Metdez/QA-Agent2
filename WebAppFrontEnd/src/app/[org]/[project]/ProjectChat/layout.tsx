import { ProjectChat } from "@/components/Chat/projectChat/ProjectChat";
import { getOrganizationById, getProjectById } from "@/db/queries";
import { notFound } from "next/navigation";

export default async function Layout(props: {
  params: Promise<{ org: string; project: string }>;
}) {
  const { org: orgId, project: projectId } = await props.params;

  const [org, project] = await Promise.all([
    getOrganizationById(orgId),
    getProjectById(orgId, projectId),
  ]);
  if (!org || !project) return notFound();

  return <ProjectChat project={project} organization={org} />;
}
