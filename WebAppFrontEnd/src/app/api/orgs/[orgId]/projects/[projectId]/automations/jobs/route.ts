import type { AutomationJobStatus, AutomationType } from "@/db";
import type { AutomationListFilters } from "@/modules/automations/automationListFilters";
import { automationListQuerySchema } from "@/modules/automations/automationListQuerySchema";
import { listAllProjectAutomationJobs } from "@/modules/automationsJobs/listAllProjectAutomationJobs";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema as projectParamsSchema } from "../../paramsSchema";

export { GET };
export type { ListAllProjectAutomationJobsResponse };

type ListAllProjectAutomationJobsResponse = {
  jobs: {
    id: string;
    automationId: string;
    title: string;
    type: AutomationType;
    projectName: string;
    status: AutomationJobStatus;
    createdAt: string;
    updatedAt: string;
    selectedFiles: string[];
    ranBy: string;
  }[];
  total: number;
  page: number;
  pageSize: number;
};

const listQuerySchema =
  automationListQuerySchema satisfies z.ZodType<AutomationListFilters>;

const GET = withErrorHandler<ListAllProjectAutomationJobsResponse>(
  async (request, context) => {
    const { orgId, projectId } = parseUserInput(
      projectParamsSchema,
      await context.params,
    );
    const { searchParams } = new URL(request.url);
    const filters = parseUserInput(listQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      rbsCategory: searchParams.get("rbsCategory") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
      orderBy: searchParams.get("orderBy") ?? undefined,
    });

    const { jobs, total, page, pageSize } = await listAllProjectAutomationJobs({
      orgId,
      projectId,
      filters,
    });

    return NextResponse.json({
      jobs: jobs.map((job) => ({
        id: job.id,
        automationId: job.automationId,
        title: job.automationTitle,
        type: job.automationType,
        projectName: job.projectDisplayName,
        status: job.status,
        createdAt: job.createdAt.toISOString(),
        updatedAt: job.updatedAt.toISOString(),
        selectedFiles: job.selectedFiles,
        ranBy: job.ranBy,
      })),
      total,
      page,
      pageSize,
    });
  },
);
