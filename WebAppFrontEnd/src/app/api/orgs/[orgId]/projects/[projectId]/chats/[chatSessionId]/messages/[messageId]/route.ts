import {
  updateMessage,
  type UpdateMessageData,
} from "@/modules/chat/updateMessage";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  chatSessionId: z.string(),
  messageId: z.string(),
});

const patchBodySchema = z.object({
  feedback: z.enum(["POSITIVE", "NEGATIVE"]).nullable().optional(),
}) satisfies z.ZodType<UpdateMessageData>;

export type UpdateMessageInput = z.infer<typeof patchBodySchema>;
export type UpdateMessageResponse = { success: boolean };

export const PATCH = withErrorHandler<UpdateMessageResponse>(
  async (request, context) => {
    const { orgId, projectId, chatSessionId, messageId } = parseUserInput(
      paramsSchema,
      await context.params,
    );

    const body = await request.json();
    const data = parseUserInput(patchBodySchema, body);

    await updateMessage({
      orgId,
      projectId,
      sessionId: chatSessionId,
      messageId,
      data,
    });

    return NextResponse.json({ success: true });
  },
);
