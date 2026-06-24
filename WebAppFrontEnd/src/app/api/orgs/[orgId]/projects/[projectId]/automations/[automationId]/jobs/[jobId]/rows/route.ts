import { listProjectAutomationJobRowResponses } from "@/modules/automationsJobs/automationJobRowResponses";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema as projectParamsSchema } from "../../../../../paramsSchema";

export { GET };
export type { ListProjectAutomationJobRowResponsesResponse };

const paramsSchema = projectParamsSchema.extend({
  automationId: z.uuid(),
  jobId: z.uuid(),
});

type ListProjectAutomationJobRowResponsesResponse = JSONed<
  Awaited<ReturnType<typeof listProjectAutomationJobRowResponses>>
>;

const GET = withErrorHandler<ListProjectAutomationJobRowResponsesResponse>(
  async (_request, context) => {
    const { orgId, jobId } = parseUserInput(paramsSchema, await context.params);

    const result = await listProjectAutomationJobRowResponses({
      orgId,
      jobId,
    });

    return NextResponse.json(result);
  },
);
