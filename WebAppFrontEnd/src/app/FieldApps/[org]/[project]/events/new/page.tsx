import { getProjectById } from "@/db/queries";
import { findAutodeskIntegration } from "@/modules/autodesk/db/queries/integrations";
import { getAutodeskInputs } from "@/modules/autodesk/fieldEvent/getAutodeskInputs";
import { notFound } from "next/navigation";
import { NewEvent } from "./NewEvent";

export default async function NewEventPage({
  params,
}: {
  params: Promise<{ org: string; project: string }>;
}) {
  const { org, project: projectId } = await params;

  const project = await getProjectById(org, projectId);
  if (!project) return notFound();

  const integration = await findAutodeskIntegration(projectId);
  const autodeskProjectId = integration?.accProjectId ?? null;

  const accInputs = autodeskProjectId
    ? await getAutodeskInputs(autodeskProjectId)
    : undefined;

  return <NewEvent orgId={org} projectId={projectId} accInputs={accInputs} />;
}
