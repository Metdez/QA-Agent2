import { DocumentLayoutWrapper } from "@/components/document-preview/document-layout-wrapper";
import { DocumentLayoutProvider } from "@/components/document-preview/document-preview-context";
import { db } from "@/db";
import { notFound } from "next/navigation";
import { IssueDetailTracker } from "../IssueDetailTracker";
import { Data } from "./Data";
import { Details } from "./Details";
import { FieldEventSourcesSidePanel } from "./FieldEventSourcesSidePanel";
import { FieldEventSourcesProvider } from "./FieldEventSourcesState";
import { Synthesis } from "./Synthesis";

export { FieldEvent };

interface FieldEventProps {
  fieldEventId: string;
  orgId: string;
  projectId: string;
}

const parseResponseText = (response: string): string => {
  try {
    const parsed = JSON.parse(response);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "response" in parsed &&
      typeof parsed.response === "string"
    ) {
      return parsed.response;
    }
    return response;
  } catch {
    return response;
  }
};

const getFieldEvent = async (
  orgId: string,
  projectId: string,
  fieldEventId: string,
) => {
  const result = await db.query.fieldEvent.findFirst({
    with: {
      user: { columns: { name: true } },
      project: { columns: { name: true } },
      eventAnalysisQueries: true,
    },
    where: (fieldEvent, { eq, and }) =>
      and(
        eq(fieldEvent.id, fieldEventId),
        eq(fieldEvent.orgId, orgId),
        eq(fieldEvent.projectId, projectId),
      ),
  });
  if (!result) throw notFound();
  const { synthesis, project, eventAnalysisQueries, ...fieldEvent } = result;

  const analysis = {
    synthesis,
    perQuery: eventAnalysisQueries
      .filter((q) => q.kind === "per_query")
      .map((q) => ({ ...q, response: parseResponseText(q.response) })),
    nextSteps: (() => {
      const next = eventAnalysisQueries.find((q) => q.kind === "next_steps");
      return next
        ? { ...next, response: parseResponseText(next.response) }
        : undefined;
    })(),
  };

  return { fieldEvent, project, analysis };
};

type GetFieldEventResult = Awaited<ReturnType<typeof getFieldEvent>>;
export type FieldEventData = GetFieldEventResult["fieldEvent"];
export type Analysis = GetFieldEventResult["analysis"];
export type Project = GetFieldEventResult["project"];

const FieldEvent = async ({
  fieldEventId,
  orgId,
  projectId,
}: FieldEventProps) => {
  const { fieldEvent, project, analysis } = await getFieldEvent(
    orgId,
    projectId,
    fieldEventId,
  );
  return (
    <DocumentLayoutProvider orgId={orgId} projectId={projectId}>
      <FieldEventSourcesProvider>
        <DocumentLayoutWrapper
          className="min-h-0"
          MainPanel={
            <div className="flex flex-col flex-[1_0_0] min-h-0 overflow-y-auto">
              <IssueDetailTracker
                eventId={fieldEvent.id}
                projectId={fieldEvent.projectId}
                eventType={fieldEvent.type || fieldEvent.priority || "unknown"}
              />
              <Data event={fieldEvent} />
              <Synthesis
                event={fieldEvent}
                project={project}
                org={{ id: orgId }}
                analysis={analysis}
              />
              <Details event={fieldEvent} />
            </div>
          }
          SidePanel={
            <FieldEventSourcesSidePanel
              orgId={orgId}
              projectId={fieldEvent.projectId}
              eventId={fieldEvent.id}
            />
          }
        />
      </FieldEventSourcesProvider>
    </DocumentLayoutProvider>
  );
};
