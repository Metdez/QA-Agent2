import { authorizeUser } from "@/lib/auth";
import { chatAiModelSchema, chatDesiredOutputSchema } from "@/lib/chatAiModel";
import { requestContextFromHeaders, runWithRequestContext } from "@/lib/logs";
import { createNdjsonStreamResponse } from "@/lib/streamNdjsonResponse";
import { postProjectChatSessionMessageWithRAG } from "@/modules/chat/postProjectChatSessionMessageWithRAG";
import { JSONed } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { getLocale } from "next-intl/server";
import { z } from "zod/v4";

const paramsSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
  chatSessionId: z.string(),
});

const postMessageBodySchema = z.object({
  query: z.string().min(1),
  documentVersionIds: z.array(z.uuid()).optional(),
  useProjectIndex: z.boolean().optional(),
  model: chatAiModelSchema.optional(),
  agenticChat: z.boolean().optional(),
  desiredOutput: chatDesiredOutputSchema.optional(),
});

export type PostMessageInput = z.infer<typeof postMessageBodySchema>;
export type PostMessageOutput = JSONed<
  Awaited<ReturnType<typeof postProjectChatSessionMessageWithRAG>>
>;

export async function POST(
  request: Request,
  context: { params: Promise<unknown> },
) {
  const { orgId, projectId, chatSessionId } = parseUserInput(
    paramsSchema,
    await context.params,
  );

  const { userId } = await authorizeUser(orgId);

  const {
    query,
    documentVersionIds,
    useProjectIndex,
    model,
    agenticChat,
    desiredOutput,
  } = parseUserInput(postMessageBodySchema, await request.json());
  const resolvedDocumentVersionIds = useProjectIndex
    ? []
    : (documentVersionIds ?? []);

  const locale = await getLocale();

  return runWithRequestContext(requestContextFromHeaders(request.headers), () =>
    createNdjsonStreamResponse({
      fallbackErrorMessage: "Streaming message failed",
      run: ({ writeToken }) =>
        postProjectChatSessionMessageWithRAG({
          userId,
          orgId,
          projectId,
          sessionId: chatSessionId,
          query,
          documentVersionIds: resolvedDocumentVersionIds,
          useProjectIndex: useProjectIndex ?? false,
          locale,
          model,
          agenticChat,
          desiredOutput,
          onToken: writeToken,
        }),
    }),
  );
}
