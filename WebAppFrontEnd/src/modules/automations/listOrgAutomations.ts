import { automation, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { textSearch } from "@/lib/db/textSimilarity";
import { resolvePagination } from "@/lib/pagination";
import { getOrgAutomationOrderBy } from "@/modules/automations/automationSortOrder";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import {
  isRbsCategory,
  type AutomationListFilters,
} from "./automationListFilters";
import type { OrgAutomationListItem } from "./orgAutomationS3";

export { listOrgAutomations };
export type { ListOrgAutomationsResult };

type ListOrgAutomationsResult = {
  automations: OrgAutomationListItem[];
  total: number;
  page: number;
  pageSize: number;
};

const listOrgAutomations = async ({
  orgId,
  filters,
}: {
  orgId: string;
  filters?: AutomationListFilters;
}): Promise<ListOrgAutomationsResult> => {
  await authorizeUser(orgId);

  const searchQuery = filters?.search?.trim();
  const rbsCategoryValue = filters?.rbsCategory;
  const pagination = resolvePagination(filters);

  const titleSearch = searchQuery
    ? textSearch(automation.title, searchQuery)
    : undefined;

  const whereConditions = [
    eq(automation.orgId, orgId),
    isNull(automation.deletedAt),
    ...(isRbsCategory(rbsCategoryValue)
      ? [eq(automation.rbsCategory, rbsCategoryValue)]
      : []),
    ...(titleSearch ? [titleSearch.condition] : []),
  ];

  const whereClause = and(...whereConditions);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(automation)
    .where(whereClause);

  const orderByClauses = [
    ...(titleSearch ? [desc(titleSearch.similarity)] : []),
    ...getOrgAutomationOrderBy(filters?.orderBy, Boolean(titleSearch)),
  ];

  const baseQuery = db
    .select({
      id: automation.id,
      title: automation.title,
      type: automation.type,
      createdAt: automation.createdAt,
      updatedAt: automation.updatedAt,
      createdBy: automation.createdBy,
      rbsCategory: automation.rbsCategory,
    })
    .from(automation)
    .where(whereClause)
    .orderBy(...orderByClauses);

  const rows = pagination
    ? await baseQuery.limit(pagination.pageSize).offset(pagination.offset)
    : await baseQuery;

  const automations = rows.map((row) => ({
    id: row.id,
    title: row.title,
    type: row.type,
    createdAt: row.createdAt.toISOString(),
    lastModified: row.updatedAt.toISOString(),
    createdBy: row.createdBy,
    rbsCategory: row.rbsCategory,
  }));

  return {
    automations,
    total: count,
    page: pagination?.page ?? 1,
    pageSize: pagination?.pageSize ?? count,
  };
};
