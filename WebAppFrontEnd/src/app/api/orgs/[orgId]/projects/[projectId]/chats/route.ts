import { deleteSessions } from "@/modules/chat/deleteSessions";
import { listSessions } from "@/modules/chat/listSessions";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema } from "../paramsSchema";

export { DELETE, GET };

export type ListSessionsResponse = {
  sessions: JSONed<Awaited<ReturnType<typeof listSessions>>>;
};

const GET = withErrorHandler<ListSessionsResponse>(async (request, context) => {
  const { orgId, projectId } = parseUserInput(
    paramsSchema,
    await context.params,
  );
  const sessions = await listSessions({ orgId, projectId });
  return NextResponse.json({ sessions });
});

const deleteBulkSchema = z.object({
  sessionIds: z.array(z.string()).min(1),
});

export type DeleteSessionsInput = z.infer<typeof deleteBulkSchema>;
export type DeleteSessionsOutput = JSONed<
  Awaited<ReturnType<typeof deleteSessions>>
>;

const DELETE = withErrorHandler<DeleteSessionsOutput>(
  async (request, context) => {
    const { orgId, projectId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const body = await request.json();
    const { sessionIds } = parseUserInput(deleteBulkSchema, body);

    const result = await deleteSessions({
      orgId,
      projectId,
      sessionIds,
    });

    return NextResponse.json(result);
  },
);
