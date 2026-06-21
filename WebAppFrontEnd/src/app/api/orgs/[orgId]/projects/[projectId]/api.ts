import { request } from "@/lib/request";
import type { UpdateProjectBody, UpdateProjectResponse } from "./route";

export type { UpdateProjectBody, UpdateProjectResponse };
export { updateProject };

const updateProject = (
  orgId: string,
  projectId: string,
  data: UpdateProjectBody,
) =>
  request<UpdateProjectResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
