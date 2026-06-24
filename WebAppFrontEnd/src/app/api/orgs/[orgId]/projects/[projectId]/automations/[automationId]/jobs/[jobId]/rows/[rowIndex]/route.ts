import { getProjectAutomationJobRowResponse } from "@/modules/automationsJobs/automationJobRowResponses";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema as projectParamsSchema } from "../../../../../../paramsSchema";

export { GET };
export type { GetProjectAutomationJobRowResponse };

const paramsSchema = projectParamsSchema.extend({
  automationId: z.uuid(),
  jobId: z.uuid(),
  rowIndex: z.string().min(1),
});

type GetProjectAutomationJobRowResponse = JSONed<
  Awaited<ReturnType<typeof getProjectAutomationJobRowResponse>>
>;

const GET = withErrorHandler<GetProjectAutomationJobRowResponse>(
  async (_request, context) => {
    const { orgId, jobId, rowIndex } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const result = await getProjectAutomationJobRowResponse({
      orgId,
      jobId,
      rowIndex,
    });

    return NextResponse.json(result);
  },
);
