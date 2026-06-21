import { getProjectById } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { serverLogger } from "@/lib/logs";
import { publishIssue as publishAutodeskIssue } from "@/modules/autodesk/api/publishIssue";
import { generateAndSaveAnalysis } from "@/modules/fieldEvent/generateAndSaveAnalysis";
import {
  FieldEventUpdate,
  patchFieldEvent,
} from "@/modules/fieldEvent/queries/queries";
import { NotFoundError } from "@/utils/api-errors";

export { updateFieldEvent };
export type { UpdateFieldEventInput };

type UpdateFieldEventInput = FieldEventUpdate & {
  title: string;
  description: string;
  location: string | null;
  dueDate: Date | null;
  priority: "LOW" | "MEDIUM" | "HIGH";
  matchedPotentialRisk: string;
  enlayeRiskClassification: string;
  accIssueTypeId: string | null;
  accRootCauseId: string | null;
  accIssueSubtypeLabel: string | null;
  accRootCauseLabel: string | null;
  autodeskProjectId?: string | null;
};

const updateFieldEvent = async (
  context: { eventId: string; orgId: string; projectId: string },
  fieldEvent: UpdateFieldEventInput,
  locale: string,
) => {
  await authorizeUser(context.orgId);
  const project = await getProjectById(context.orgId, context.projectId);
  if (!project) throw new NotFoundError("Project not found");

  const { autodeskProjectId, ...fieldEventData } = fieldEvent;
  const updatedFieldEvent = await patchFieldEvent(context, fieldEventData);

  if (autodeskProjectId) {
    try {
      if (!fieldEvent.accIssueTypeId)
        throw new Error("Issue Type ID is required to publish ACC issue.");
      await publishAutodeskIssue({
        projectId: autodeskProjectId,
        title: fieldEvent.title,
        description: fieldEvent.description,
        issueSubtypeId: fieldEvent.accIssueTypeId,
        rootCauseId: fieldEvent.accRootCauseId ?? undefined,
        locationDetails: fieldEvent.location ?? undefined,
        dueDate: fieldEvent.dueDate ?? undefined,
      });
    } catch (error) {
      serverLogger.error({ err: error }, "Failed to publish ACC issue");
    }
  }

  await generateAndSaveAnalysis(
    context,
    updatedFieldEvent,
    locale,
    project.name,
  );

  return updatedFieldEvent;
};
