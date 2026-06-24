import { authorizeUser } from "@/lib/auth";
import { getMessageContexts } from "@/modules/chat/getMessageContexts";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  chatSessionId: z.string(),
  messageId: z.string(),
});

export type GetMessageContextsResponse = JSONed<
  Awaited<ReturnType<typeof getMessageContexts>>
>;

export const GET = withErrorHandler<GetMessageContextsResponse>(
  async (_request, context) => {
    const { orgId, projectId, chatSessionId, messageId } = parseUserInput(
      paramsSchema,
      await context.params,
    );
    const { userId } = await authorizeUser(orgId);
    const contexts = await getMessageContexts({
      orgId,
      projectId,
      sessionId: chatSessionId,
      messageId,
      userId,
    });
    return NextResponse.json(contexts);
  },
);
