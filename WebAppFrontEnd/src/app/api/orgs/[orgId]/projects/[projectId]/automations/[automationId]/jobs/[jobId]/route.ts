import { deleteProjectAutomationJob } from "@/modules/automationsJobs/deleteProjectAutomationJob";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema as projectParamsSchema } from "../../../../paramsSchema";

export { DELETE };
export type { DeleteProjectAutomationJobResponse };

const paramsSchema = projectParamsSchema.extend({
  automationId: z.uuid(),
  jobId: z.uuid(),
});

type DeleteProjectAutomationJobResponse = JSONed<
  Awaited<ReturnType<typeof deleteProjectAutomationJob>>
>;

const DELETE = withErrorHandler<DeleteProjectAutomationJobResponse>(
  async (_request, context) => {
    const { orgId, jobId } = parseUserInput(paramsSchema, await context.params);

    const result = await deleteProjectAutomationJob({ orgId, jobId });

    return NextResponse.json(result);
  },
);
