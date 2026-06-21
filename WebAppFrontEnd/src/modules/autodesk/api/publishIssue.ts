import { authenticateUser } from "@/lib/auth";
import { postAutodesk } from "@/modules/autodesk/api/fetchAutodesk";
import { getAutodeskToken } from "@/modules/autodesk/tokens/getAutodeskToken";

interface PublishIssuePayload {
  projectId: string;
  title: string;
  description: string;
  issueSubtypeId: string;
  rootCauseId?: string;
  locationDetails?: string;
  assignedTo?: string;
  assignedToType?: string;
  dueDate?: Date;
  startDate?: string;
}

export async function publishIssue(payload: PublishIssuePayload) {
  const { userId } = await authenticateUser();

  // Get valid access token
  const token = await getAutodeskToken(userId);
  if (!token) {
    throw new Error("Failed to get Autodesk token");
  }

  const body = JSON.stringify({
    title: payload.title,
    description: payload.description,
    issueSubtypeId: payload.issueSubtypeId,
    rootCauseId: payload.rootCauseId,
    status: "open",
    locationDetails: payload.locationDetails,
    assignedTo: payload.assignedTo,
    assignedToType: payload.assignedToType,
    dueDate: payload.dueDate?.toISOString().slice(0, 10),
    startDate: payload.startDate,
    published: true,
  });

  const res = await postAutodesk(
    `/construction/issues/v1/projects/${payload.projectId}/issues`,
    token,
    body,
  );

  return res;
}
