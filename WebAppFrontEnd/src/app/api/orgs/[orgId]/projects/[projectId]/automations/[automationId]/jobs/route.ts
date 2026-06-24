import {
  getProjectById,
  type AutomationJobStatus,
  type AutomationType,
} from "@/db";
import { authorizeUser } from "@/lib/auth";
import { createAutomationJob } from "@/modules/automationsJobs/createAutomationJob";
import { listProjectAutomationJobs } from "@/modules/automationsJobs/listProjectAutomationJobs";
import { NotFoundError, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { getLocale } from "next-intl/server";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema as projectParamsSchema } from "../../../paramsSchema";

export { GET, POST };
export type {
  CreateAutomationJobInput,
  CreateAutomationJobResponse,
  ListProjectAutomationJobsResponse,
};

type ListProjectAutomationJobsResponse = {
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
};

const paramsSchema = projectParamsSchema.extend({
  automationId: z.uuid(),
});

const GET = withErrorHandler<ListProjectAutomationJobsResponse>(
  async (_request, context) => {
    const { orgId, projectId, automationId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const { jobs } = await listProjectAutomationJobs({
      orgId,
      projectId,
      automationId,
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
    });
  },
);

const createBodySchema = z.object({
  selectedFiles: z.array(z.uuid()),
});

type CreateAutomationJobInput = z.infer<typeof createBodySchema>;

type CreateAutomationJobResponse = { success: true; jobId: string };

const POST = withErrorHandler<CreateAutomationJobResponse>(
  async (request, context) => {
    const { orgId, projectId, automationId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const { userId, org } = await authorizeUser(orgId);

    const project = await getProjectById(orgId, projectId);
    if (!project) throw new NotFoundError("Project not found");

    const body = parseUserInput(createBodySchema, await request.json());

    const jobId = await createAutomationJob({
      org: { id: orgId, name: org.name },
      automationId,
      project,
      selectedFiles: body.selectedFiles,
      ranBy: { id: userId },
      language: await getLocale(),
    });

    return NextResponse.json({ success: true, jobId });
  },
);
