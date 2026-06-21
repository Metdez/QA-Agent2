import { request } from "@/lib/request";
import {
  buildAutomationFilterParams,
  type AutomationListFilters,
} from "@/modules/automations/automationListFilters";
import type { GetProjectAutomationJobResultsResponse } from "./[automationId]/jobs/[jobId]/results/route";
import type { DeleteProjectAutomationJobResponse } from "./[automationId]/jobs/[jobId]/route";
import type { GetProjectAutomationJobRowResponse } from "./[automationId]/jobs/[jobId]/rows/[rowIndex]/route";
import type { ListProjectAutomationJobRowResponsesResponse } from "./[automationId]/jobs/[jobId]/rows/route";
import type {
  CreateAutomationJobInput,
  CreateAutomationJobResponse,
  ListProjectAutomationJobsResponse,
} from "./[automationId]/jobs/route";
import type { ListAllProjectAutomationJobsResponse } from "./jobs/route";

export {
  createAutomationJob,
  deleteProjectAutomationJob,
  getProjectAutomationJobResults,
  getProjectAutomationJobRowResponse,
  listAllProjectAutomationJobs,
  listProjectAutomationJobRowResponses,
  listProjectAutomationJobs,
};
export type {
  CreateAutomationJobInput,
  CreateAutomationJobResponse,
  DeleteProjectAutomationJobResponse,
  GetProjectAutomationJobResultsResponse,
  GetProjectAutomationJobRowResponse,
  ListAllProjectAutomationJobsResponse,
  ListProjectAutomationJobRowResponsesResponse,
  ListProjectAutomationJobsResponse,
};

const listAllProjectAutomationJobs = (
  orgId: string,
  projectId: string,
  filters?: AutomationListFilters,
) => {
  const query = buildAutomationFilterParams(filters);
  return request<ListAllProjectAutomationJobsResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/automations/jobs${query ? `?${query}` : ""}`,
  );
};

const listProjectAutomationJobs = (
  orgId: string,
  projectId: string,
  automationId: string,
) =>
  request<ListProjectAutomationJobsResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/automations/${encodeURIComponent(automationId)}/jobs`,
  );

const deleteProjectAutomationJob = (
  orgId: string,
  projectId: string,
  automationId: string,
  jobId: string,
) =>
  request<DeleteProjectAutomationJobResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/automations/${encodeURIComponent(automationId)}/jobs/${encodeURIComponent(jobId)}`,
    { method: "DELETE" },
  );

const getProjectAutomationJobResults = (
  orgId: string,
  projectId: string,
  automationId: string,
  jobId: string,
) =>
  request<GetProjectAutomationJobResultsResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/automations/${encodeURIComponent(automationId)}/jobs/${encodeURIComponent(jobId)}/results`,
  );

const getProjectAutomationJobRowResponse = (
  orgId: string,
  projectId: string,
  automationId: string,
  jobId: string,
  rowIndex: string,
) =>
  request<GetProjectAutomationJobRowResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/automations/${encodeURIComponent(automationId)}/jobs/${encodeURIComponent(jobId)}/rows/${encodeURIComponent(rowIndex)}`,
  );

const listProjectAutomationJobRowResponses = (
  orgId: string,
  projectId: string,
  automationId: string,
  jobId: string,
) =>
  request<ListProjectAutomationJobRowResponsesResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/automations/${encodeURIComponent(automationId)}/jobs/${encodeURIComponent(jobId)}/rows`,
  );

const createAutomationJob = (
  orgId: string,
  projectId: string,
  automationId: string,
  input: CreateAutomationJobInput,
) =>
  request<CreateAutomationJobResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/automations/${encodeURIComponent(automationId)}/jobs`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
