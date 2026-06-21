import { authorizeUser } from "@/lib/auth";
import { getFieldEventContexts } from "@/modules/fieldEvent/getFieldEventContexts";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  eventId: z.string(),
});

export type GetFieldEventContextsResponse = JSONed<
  Awaited<ReturnType<typeof getFieldEventContexts>>
>;

export const GET = withErrorHandler<GetFieldEventContextsResponse>(
  async (_request, context) => {
    const { orgId, projectId, eventId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    await authorizeUser(orgId);

    const contexts = await getFieldEventContexts({
      orgId,
      projectId,
      eventId,
    });

    return NextResponse.json(contexts);
  },
);
