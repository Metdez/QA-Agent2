import { getProjectById } from "@/db";
import { findAutodeskIntegration } from "@/modules/autodesk/db/queries/integrations";
import { getAutodeskInputs } from "@/modules/autodesk/fieldEvent/getAutodeskInputs";
import { findFieldEvent } from "@/modules/fieldEvent/queries/queries";
import { notFound } from "next/navigation";
import { EventDraftForm } from "./EventDraftForm";

export default async function NewEventPage({
  params,
}: {
  params: Promise<{ org: string; project: string; id: string }>;
}) {
  const { id, org, project: projectId } = await params;

  const project = await getProjectById(org, projectId);
  if (!project) return notFound();

  const fieldEvent = await findFieldEvent(org, projectId, id);
  if (!fieldEvent) return notFound();

  const integration = await findAutodeskIntegration(project.id);
  const autodeskProjectId = integration?.accProjectId ?? null;
  const accInputs = autodeskProjectId
    ? await getAutodeskInputs(autodeskProjectId)
    : undefined;

  return (
    <EventDraftForm
      project={project}
      draftData={fieldEvent}
      accInputs={accInputs}
      autodeskProjectId={autodeskProjectId}
    />
  );
}
