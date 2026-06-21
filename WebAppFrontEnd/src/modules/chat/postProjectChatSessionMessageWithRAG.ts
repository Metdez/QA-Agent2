import { db, getProjectById, projectChatMessage } from "@/db";
import { DEFAULT_CHAT_AI_MODEL, type ChatAIModel } from "@/lib/chatAiModel";
import { getProjectChatSession } from "@/modules/chat/getProjectChatSession";
import type { ChatDesiredOutput } from "@/modules/chat/queryRag";
import { queryRagStream, type Message } from "@/modules/chat/queryRag";
import { saveRagContexts } from "@/modules/chat/saveRagContexts";
import { NotFoundError } from "@/utils/api-errors";

export async function postProjectChatSessionMessageWithRAG({
  userId,
  orgId,
  projectId,
  sessionId,
  query,
  documentVersionIds,
  useProjectIndex = false,
  locale,
  model,
  agenticChat = true,
  desiredOutput,
  onToken,
}: {
  userId: string;
  orgId: string;
  projectId: string;
  sessionId: string;
  query: string;
  documentVersionIds: string[];
  useProjectIndex?: boolean;
  locale: string;
  model?: ChatAIModel;
  agenticChat?: boolean;
  desiredOutput?: ChatDesiredOutput;
  onToken: (token: string) => void;
}) {
  // Load session and verify ownership
  const session = await getProjectChatSession({
    chatId: sessionId,
    orgId,
    projectId,
    userId,
  });

  // Build conversation history from session messages
  const conversationHistory = session.projectChatMessages.flatMap(
    (m): Message[] => [
      {
        role: "user",
        content: m.query,
      },
      {
        role: "assistant",
        content: m.response,
      },
    ],
  );

  const proj = await getProjectById(orgId, projectId);
  if (!proj) throw new NotFoundError("Project not found");

  const resolvedModel = model ?? DEFAULT_CHAT_AI_MODEL;

  // Call RAG with conversation history.
  const ragResult = await queryRagStream({
    agenticChat,
    query,
    documentVersionIds,
    useProjectIndex,
    orgId,
    projectId,
    conversationHistory,
    projectName: proj.name,
    locale,
    model: resolvedModel,
    desiredOutput,
    onToken,
  });

  // Insert message and save contexts
  await db.transaction(async (tx) => {
    const [message] = await tx
      .insert(projectChatMessage)
      .values({
        chatSessionId: sessionId,
        query,
        response: ragResult.response,
        model: resolvedModel,
        usedProjectIndex: useProjectIndex,
      })
      .returning();

    await saveRagContexts(
      tx,
      message.id,
      ragResult.contexts,
      ragResult.resolvedFiles,
      useProjectIndex,
    );
  });

  return await getProjectChatSession({
    chatId: sessionId,
    orgId,
    projectId,
    userId,
  });
}
