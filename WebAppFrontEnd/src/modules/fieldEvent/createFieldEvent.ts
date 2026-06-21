import { getServerBackendFetch } from "@/lib/api/backend/server";
import { handleErrors } from "@/lib/api/backend/shared";
import { authorizeUser } from "@/lib/auth";
import { insertFieldEvent } from "@/modules/fieldEvent/queries/queries";

export { createFieldEvent };
export type { CreateFieldEventInput };

type AccInputs = {
  issueTypes: {
    id: string;
    title: string;
    isActive: boolean;
    subtypes: { id: string; title: string; isActive: boolean }[];
  }[];
  rootCauseCategories: {
    id: string;
    title: string;
    isActive: boolean;
    rootCauses: { id: string; title: string; isActive: boolean }[];
  }[];
};

type CreateFieldEventInput = {
  userVoiceTranscript: string;
  userNotes: string;
  pictureUrls: string[];
  priority: "LOW" | "MEDIUM" | "HIGH";
  accInputs?: AccInputs;
};

const createFieldEvent = async (
  context: { orgId: string; projectId: string },
  input: CreateFieldEventInput,
) => {
  const { org } = await authorizeUser(context.orgId);

  const backendClient = await getServerBackendFetch();
  const transcriptData = await handleErrors(
    backendClient.POST("/fieldapps/issues/transcript", {
      body: {
        userVoiceTranscript: input.userVoiceTranscript,
        userNotes: input.userNotes,
        accInputs: input.accInputs,
        metrics: { org_name: org.name },
      },
    }),
  );

  return insertFieldEvent(context, {
    userVoiceTranscript: input.userVoiceTranscript,
    userNotes: input.userNotes,
    pictureUrls: input.pictureUrls,
    priority: input.priority,
    status: "DRAFT",
    description: transcriptData.description ?? "",
    title: transcriptData.title ?? "",
    location: transcriptData.location_details,
    dueDate: transcriptData.due_date ? new Date(transcriptData.due_date) : null,
    type: transcriptData.enlaye_risk_classification,
    matchedPotentialRisk: transcriptData.matched_potential_risk ?? "Unknown",
    enlayeRiskClassification: transcriptData.enlaye_risk_classification,
    ...(transcriptData.acc && {
      accIssueTypeId: transcriptData.acc.issue_type_id,
      accRootCauseId: transcriptData.acc.root_cause_id,
      accRootCauseCategoryId: transcriptData.acc.root_cause_category_id,
      accIssueSubtypeId: transcriptData.acc.subtype_id,
    }),
  });
};
