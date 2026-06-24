import { chatSession, db, getProjectById, projectChatMessage } from "@/db";
import { type ChatAIModel, DEFAULT_CHAT_AI_MODEL } from "@/lib/chatAiModel";
import { getProjectChatSession } from "@/modules/chat/getProjectChatSession";
import type { ChatDesiredOutput } from "@/modules/chat/queryRag";
import { queryRagStream } from "@/modules/chat/queryRag";
import { saveRagContexts } from "@/modules/chat/saveRagContexts";
import { NotFoundError } from "@/utils/api-errors";

export async function createProjectChatSessionWithRAG({
  userId,
  orgId,
  projectId,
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
  query: string;
  documentVersionIds: string[];
  useProjectIndex?: boolean;
  locale: string;
  model?: ChatAIModel;
  agenticChat?: boolean;
  desiredOutput?: ChatDesiredOutput;
  onToken: (token: string) => void;
}) {
  // Get project info
  const proj = await getProjectById(orgId, projectId);

  if (!proj) throw new NotFoundError("Project not found");

  const resolvedModel = model ?? DEFAULT_CHAT_AI_MODEL;

  // Call RAG with no conversation history (first message).
  const ragResult = await queryRagStream({
    agenticChat,
    query,
    documentVersionIds,
    useProjectIndex,
    orgId,
    projectId,
    conversationHistory: undefined,
    projectName: proj.name,
    locale,
    model: resolvedModel,
    desiredOutput,
    onToken,
  });

  // Create session + message in DB (transaction)
  const newSession = await db.transaction(async (tx) => {
    const [session] = await tx
      .insert(chatSession)
      .values({
        name: query,
        userId,
        orgId,
        projectId,
        type: "PROJECT",
      })
      .returning();

    const [message] = await tx
      .insert(projectChatMessage)
      .values({
        chatSessionId: session.id,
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

    return session;
  });

  return getProjectChatSession({
    orgId,
    projectId,
    chatId: newSession.id,
    userId,
  });
}
