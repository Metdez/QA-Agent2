import { authorizeUser } from "@/lib/auth";
import { deleteSession } from "@/modules/chat/deleteSession";
import { getProjectChatSession } from "@/modules/chat/getProjectChatSession";
import { updateChatSession } from "@/modules/chat/updateChatSession";
import { JSONed, withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { paramsSchema as parentParamsSchema } from "../../paramsSchema";

export { DELETE, PATCH };

const paramsSchema = parentParamsSchema.extend({
  chatSessionId: z.string(),
});

export type GetSessionResponse = JSONed<
  Awaited<ReturnType<typeof getProjectChatSession>>
>;

export const GET = withErrorHandler<GetSessionResponse>(
  async (request, context) => {
    const { orgId, projectId, chatSessionId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const { userId } = await authorizeUser(orgId);

    const session = await getProjectChatSession({
      orgId,
      projectId,
      chatId: chatSessionId,
      userId,
    });

    return NextResponse.json(session);
  },
);

const patchBodySchema = z.object({
  name: z.string().optional(),
  isStarred: z.boolean().optional(),
});

export type PatchSessionResponse = {
  session: JSONed<Awaited<ReturnType<typeof updateChatSession>>>;
};

const PATCH = withErrorHandler<PatchSessionResponse>(
  async (request, context) => {
    const { orgId, projectId, chatSessionId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const updateData = parseUserInput(patchBodySchema, await request.json());

    const session = await updateChatSession({
      orgId,
      projectId,
      data: updateData,
      chatSessionId,
    });

    return NextResponse.json({ session });
  },
);

export type DeleteSessionResponse = { success: boolean };

const DELETE = withErrorHandler<DeleteSessionResponse>(
  async (request, context) => {
    const { orgId, projectId, chatSessionId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    await deleteSession({
      orgId,
      projectId,
      sessionId: chatSessionId,
    });

    return NextResponse.json({ success: true });
  },
);
