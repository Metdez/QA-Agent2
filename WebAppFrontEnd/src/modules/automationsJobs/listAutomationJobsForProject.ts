import { automation, automationJob, db, project } from "@/db";
import type { AutomationJob, AutomationType } from "@/db/schema";
import { textSearch } from "@/lib/db/textSimilarity";
import { resolvePagination } from "@/lib/pagination";
import {
  isRbsCategory,
  type AutomationListFilters,
} from "@/modules/automations/automationListFilters";
import { getAutomationJobOrderBy } from "@/modules/automations/automationSortOrder";
import { and, desc, eq, isNull, sql } from "drizzle-orm";

export { listAutomationJobsForProject };

type AutomationJobWithAutomation = AutomationJob & {
  automationTitle: string;
  automationType: AutomationType;
  projectDisplayName: string;
};

type ListAutomationJobsResult = {
  jobs: AutomationJobWithAutomation[];
  total: number;
  page: number;
  pageSize: number;
};

const listAutomationJobsForProject = async ({
  orgId,
  projectId,
  automationId,
  filters,
}: {
  orgId: string;
  projectId: string;
  automationId?: string;
  filters?: AutomationListFilters;
}): Promise<ListAutomationJobsResult> => {
  const searchQuery = filters?.search?.trim();
  const rbsCategoryValue = filters?.rbsCategory;
  const pagination = resolvePagination(filters);

  const titleSearch = searchQuery
    ? textSearch(automation.title, searchQuery)
    : undefined;

  const conditions = [
    eq(automationJob.orgId, orgId),
    eq(automationJob.projectId, projectId),
    isNull(automation.deletedAt),
    ...(automationId ? [eq(automationJob.automationId, automationId)] : []),
    ...(isRbsCategory(rbsCategoryValue)
      ? [eq(automation.rbsCategory, rbsCategoryValue)]
      : []),
    ...(titleSearch ? [titleSearch.condition] : []),
  ];

  const whereClause = and(...conditions);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(automationJob)
    .innerJoin(automation, eq(automationJob.automationId, automation.id))
    .where(whereClause);

  const orderByClauses = [
    ...(titleSearch ? [desc(titleSearch.similarity)] : []),
    ...getAutomationJobOrderBy(filters?.orderBy),
  ];

  const baseQuery = db
    .select({
      job: automationJob,
      automationTitle: automation.title,
      automationType: automation.type,
      projectDisplayName: project.displayName,
    })
    .from(automationJob)
    .innerJoin(automation, eq(automationJob.automationId, automation.id))
    .innerJoin(project, eq(automationJob.projectId, project.id))
    .where(whereClause)
    .orderBy(...orderByClauses);

  const rows = pagination
    ? await baseQuery.limit(pagination.pageSize).offset(pagination.offset)
    : await baseQuery;

  return {
    jobs: rows.map((row) => ({
      ...row.job,
      automationTitle: row.automationTitle,
      automationType: row.automationType,
      projectDisplayName: row.projectDisplayName,
    })),
    total: count,
    page: pagination?.page ?? 1,
    pageSize: pagination?.pageSize ?? count,
  };
};
