import { authorizeUser } from "@/lib/auth";
import { getIntegrationLabels } from "@/modules/integrations/getIntegrationLabels";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { GET };
export type { GetIntegrationLabelsOutput };

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
});

type GetIntegrationLabelsOutput = JSONed<{
  labelsById: Record<string, string>;
}>;

const GET = withErrorHandler<GetIntegrationLabelsOutput>(async (_req, ctx) => {
  const { orgId, projectId } = parseUserInput(paramsSchema, await ctx.params);

  await authorizeUser(orgId);

  const labelsById = await getIntegrationLabels({ orgId, projectId });

  return NextResponse.json({ labelsById });
});
