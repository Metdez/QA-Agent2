import { getServerBackendFetch } from "@/lib/api/backend/server";
import { handleErrors } from "@/lib/api/backend/shared";
import { authorizeUser } from "@/lib/auth";
import { chatDesiredOutputSchema } from "@/lib/chatAiModel";
import { withErrorHandler } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
});

const improveBodySchema = z.object({
  query: z.string().min(1),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      }),
    )
    .optional(),
  desiredOutput: chatDesiredOutputSchema.optional().default("default"),
});

export type ImproveMessagePromptInput = z.infer<typeof improveBodySchema>;
export type ImproveMessagePromptResponse = {
  response: string;
};

export const POST = withErrorHandler<ImproveMessagePromptResponse>(
  async (request, context) => {
    const { orgId } = parseUserInput(paramsSchema, await context.params);
    const { org } = await authorizeUser(orgId);

    const { query, conversationHistory, desiredOutput } = parseUserInput(
      improveBodySchema,
      await request.json(),
    );

    const locale = await getLocale();

    const client = await getServerBackendFetch();
    const data = await handleErrors(
      client.POST("/chat/improve-query", {
        body: {
          query,
          conversation_history: conversationHistory,
          desired_output: desiredOutput,
          locale,
          metrics: { org_name: org.name },
        },
      }),
    );

    return NextResponse.json({ response: data?.response ?? query });
  },
);
