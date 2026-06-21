import { request } from "@/lib/request";
import { AccProject } from "@/modules/autodesk/types";

export { hasProjectAccess };

/**
 * Check if a user has access to a project.
 * @param accProjectId - The ID of the project.
 * @param userId - The ID of the user.
 * @returns The access status.
 */
const hasProjectAccess = async (accProjectId: string, userId: string) =>
  request<{ hasAccess: boolean }>(`/api/acc/has-project-access`, {
    method: "POST",
    body: JSON.stringify({ accProjectId, userId }),
  });

export type AccResponse = {
  projects: AccProject[];
};

export const fetchAutodeskProjects = async (
  hubId?: string,
): Promise<AccResponse> => {
  const params = hubId ? `?hubId=${encodeURIComponent(hubId)}` : "";
  return request<AccResponse>(`/api/acc/projects${params}`);
};
