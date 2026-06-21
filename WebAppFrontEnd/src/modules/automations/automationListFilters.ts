import { rbsCategory, type RbsCategory } from "@/db/schema";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import type { AutomationOrderKey } from "./automationOrderKey";

export {
  buildAutomationFilterParams,
  buildAutomationListResetKey,
  isRbsCategory,
  normalizeAutomationListFilters,
};
export type { AutomationListFilters, AutomationListQueryFilters };

const isRbsCategory = (value: string | undefined): value is RbsCategory =>
  value !== undefined &&
  (rbsCategory.enumValues as readonly string[]).includes(value);

type AutomationListFilters = {
  search?: string;
  rbsCategory?: string;
  page?: number;
  pageSize?: number;
  orderBy?: AutomationOrderKey | null;
};

type AutomationListQueryFilters = Omit<
  AutomationListFilters,
  "page" | "pageSize"
>;

const buildAutomationFilterParams = (
  filters?: AutomationListFilters,
): string => {
  const params = new URLSearchParams();

  if (filters?.search) params.set("search", filters.search);

  if (filters?.rbsCategory) params.set("rbsCategory", filters.rbsCategory);

  if (filters?.page !== undefined) params.set("page", String(filters.page));

  if (filters?.pageSize !== undefined)
    params.set("pageSize", String(filters.pageSize));

  if (filters?.orderBy) params.set("orderBy", filters.orderBy);

  return params.toString();
};

const buildAutomationListResetKey = (
  filters?: Pick<AutomationListFilters, "search" | "rbsCategory" | "orderBy">,
) =>
  [
    filters?.search ?? "",
    filters?.rbsCategory ?? "",
    filters?.orderBy ?? "",
  ].join("\0");

const normalizeAutomationListFilters = (
  filters?: AutomationListFilters,
): AutomationListFilters => ({
  search: filters?.search?.trim() || undefined,
  rbsCategory: filters?.rbsCategory || undefined,
  page: filters?.page ?? 1,
  pageSize: filters?.pageSize ?? DEFAULT_PAGE_SIZE,
  orderBy: filters?.orderBy || undefined,
});
