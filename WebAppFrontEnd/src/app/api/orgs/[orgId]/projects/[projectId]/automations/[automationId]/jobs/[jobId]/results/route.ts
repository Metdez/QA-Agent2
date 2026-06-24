import { getProjectAutomationJobResults } from "@/modules/automationsJobs/getProjectAutomationJobResults";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema as projectParamsSchema } from "../../../../../paramsSchema";

export { GET };
export type { GetProjectAutomationJobResultsResponse };

const paramsSchema = projectParamsSchema.extend({
  automationId: z.uuid(),
  jobId: z.uuid(),
});

type GetProjectAutomationJobResultsResponse = JSONed<
  Awaited<ReturnType<typeof getProjectAutomationJobResults>>
>;

const GET = withErrorHandler<GetProjectAutomationJobResultsResponse>(
  async (_request, context) => {
    const { orgId, jobId } = parseUserInput(paramsSchema, await context.params);

    const result = await getProjectAutomationJobResults({ orgId, jobId });

    return NextResponse.json(result);
  },
);
