"use client";

import { listAllProjectAutomationJobs } from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import type { AutomationJob } from "@/components/AutomationsJobs/types";
import {
  getEffectivePaginationPage,
  usePaginationControls,
} from "@/hooks/use-pagination";
import {
  buildAutomationListResetKey,
  normalizeAutomationListFilters,
  type AutomationListFilters,
  type AutomationListQueryFilters,
} from "@/modules/automations/automationListFilters";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

export { allProjectAutomationJobsQueryKey, useAllProjectAutomationJobs };

const allProjectAutomationJobsQueryKey = (
  orgId: string,
  projectId: string,
  filters?: AutomationListFilters,
) =>
  [
    "allProjectAutomationJobs",
    orgId,
    projectId,
    normalizeAutomationListFilters(filters),
  ] as const;

const useAllProjectAutomationJobs = (
  orgId: string,
  projectId: string,
  options?: {
    filters?: AutomationListQueryFilters;
    limit?: number;
  },
) => {
  const listFilters = options?.filters;
  const resetKey = buildAutomationListResetKey(listFilters);
  const { page, setPage, pageSize, setPageSize } =
    usePaginationControls(resetKey);
  const filters = normalizeAutomationListFilters({
    ...listFilters,
    page,
    pageSize: options?.limit ?? pageSize,
  });

  const query = useQuery({
    queryKey: allProjectAutomationJobsQueryKey(orgId, projectId, filters),
    queryFn: () => listAllProjectAutomationJobs(orgId, projectId, filters),
    placeholderData: keepPreviousData,
    refetchInterval: (queryState) => {
      const currentJobs = queryState.state.data?.jobs;
      if (!currentJobs?.length) return false;

      return currentJobs.some(
        (job: AutomationJob) =>
          job.status === "processing" || job.status === "queued",
      )
        ? 2000
        : false;
    },
  });

  const total = query.data?.total ?? 0;
  const effectivePage = getEffectivePaginationPage(
    page,
    total,
    pageSize,
    setPage,
  );

  return {
    jobs: query.data?.jobs ?? [],
    total,
    isLoadingJobs: query.isLoading,
    page: effectivePage,
    setPage,
    pageSize,
    setPageSize,
  };
};
