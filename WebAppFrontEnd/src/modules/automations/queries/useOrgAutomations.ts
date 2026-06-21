"use client";

import { listOrgAutomations } from "@/app/api/orgs/[orgId]/automations/api";
import {
  getEffectivePaginationPage,
  usePaginationControls,
} from "@/hooks/use-pagination";
import {
  buildAutomationListResetKey,
  normalizeAutomationListFilters,
  type AutomationListQueryFilters,
} from "@/modules/automations/automationListFilters";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

export { useOrgAutomations };

const useOrgAutomations = (
  orgId: string,
  options?: {
    enabled?: boolean;
    filters?: AutomationListQueryFilters;
    /** Fixed page size; fetch a single capped page (e.g. recent view). */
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
    queryKey: ["orgAutomations", orgId, filters] as const,
    queryFn: () => listOrgAutomations(orgId, filters),
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
  });

  const effectivePage = getEffectivePaginationPage(
    page,
    query.data?.total ?? 0,
    pageSize,
    setPage,
  );

  return {
    ...query,
    page: effectivePage,
    setPage,
    pageSize,
    setPageSize,
  };
};
