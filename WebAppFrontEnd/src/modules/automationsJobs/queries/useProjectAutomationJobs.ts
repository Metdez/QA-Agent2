"use client";

import { listProjectAutomationJobs } from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import type { AutomationJob } from "@/components/AutomationsJobs/types";
import { useQuery } from "@tanstack/react-query";

export {
  projectAutomationJobsQueryKey,
  projectAutomationJobsQueryOptions,
  useProjectAutomationJobs,
};

const projectAutomationJobsQueryKey = (
  orgId: string,
  projectId: string,
  automationId: string,
) => ["projectAutomationJobs", orgId, projectId, automationId] as const;

const projectAutomationJobsQueryOptions = (
  orgId: string,
  projectId: string,
  automationId: string,
) => ({
  queryKey: projectAutomationJobsQueryKey(orgId, projectId, automationId),
  queryFn: async () => {
    const data = await listProjectAutomationJobs(
      orgId,
      projectId,
      automationId,
    );
    return data.jobs;
  },
  refetchInterval: (query: {
    state: { data: AutomationJob[] | undefined };
  }) => {
    const jobs = query.state.data;
    if (!jobs?.length) return false;

    return jobs.some(
      (job) => job.status === "processing" || job.status === "queued",
    )
      ? 2000
      : false;
  },
});

const useProjectAutomationJobs = (
  orgId: string,
  projectId: string,
  automationId: string,
  options?: {
    enabled?: boolean;
  },
) =>
  useQuery({
    ...projectAutomationJobsQueryOptions(orgId, projectId, automationId),
    enabled: options?.enabled ?? true,
  });
