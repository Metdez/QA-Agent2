import { request } from "@/lib/request";
import type { CreateProjectBody, CreateProjectResponse } from "./route";

export type { CreateProjectBody, CreateProjectResponse };
export { createProject };

const createProject = (orgId: string, data: CreateProjectBody) =>
  request<CreateProjectResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
