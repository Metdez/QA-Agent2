import { authorizeUser } from "@/lib/auth";
import { chatAiModelSchema, chatDesiredOutputSchema } from "@/lib/chatAiModel";
import { requestContextFromHeaders, runWithRequestContext } from "@/lib/logs";
import { createNdjsonStreamResponse } from "@/lib/streamNdjsonResponse";
import { createProjectChatSessionWithRAG } from "@/modules/chat/createProjectChatSessionWithRAG";
import { JSONed } from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { getLocale } from "next-intl/server";
import { z } from "zod/v4";
import { paramsSchema } from "../../paramsSchema";

const bodySchema = z.object({
  query: z.string().min(1),
  documentVersionIds: z.array(z.uuid()).optional(),
  useProjectIndex: z.boolean().optional(),
  model: chatAiModelSchema.optional(),
  agenticChat: z.boolean().optional(),
  desiredOutput: chatDesiredOutputSchema.optional(),
});

export type CreateSessionInput = z.infer<typeof bodySchema>;
export type CreateSessionOutput = JSONed<
  Awaited<ReturnType<typeof createProjectChatSessionWithRAG>>
>;

export async function POST(
  request: Request,
  context: { params: Promise<unknown> },
) {
  const { orgId, projectId } = parseUserInput(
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
  } = parseUserInput(bodySchema, await request.json());
  const resolvedDocumentVersionIds = useProjectIndex
    ? []
    : (documentVersionIds ?? []);

  const locale = await getLocale();

  return runWithRequestContext(requestContextFromHeaders(request.headers), () =>
    createNdjsonStreamResponse({
      fallbackErrorMessage: "Streaming session failed",
      run: ({ writeToken }) =>
        createProjectChatSessionWithRAG({
          userId,
          orgId,
          projectId,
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
