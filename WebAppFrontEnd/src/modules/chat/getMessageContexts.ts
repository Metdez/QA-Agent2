import {
  chatSession,
  db,
  messageDocumentVersion,
  messageSubchunk,
  projectChatMessage,
} from "@/db";
import { NotFoundError } from "@/utils/api-errors";
import { and, asc, desc, eq } from "drizzle-orm";

type Props = {
  orgId: string;
  projectId: string;
  sessionId: string;
  messageId: string;
  userId: string;
};

export async function getMessageContexts(props: Props) {
  await assertMessageExists(props);

  const { messageId } = props;
  const [usedSources, selectedSources] = await Promise.all([
    getUsedSources(messageId),
    getSelectedSources(messageId),
  ]);

  return { usedSources, selectedSources };
}

const getUsedSources = async (messageId: string) =>
  db.query.messageSubchunk.findMany({
    where: eq(messageSubchunk.projectMessageId, messageId),
    with: {
      subchunk: true,
      documentVersion: {
        columns: {
          id: true,
          path: true,
          documentId: true,
        },
      },
    },
    // Match backend source ordering used for citation numbering:
    // relevance desc, then stable chunk identity for ties.
    orderBy: [
      desc(messageSubchunk.relevanceScore),
      asc(messageSubchunk.fileId),
      asc(messageSubchunk.runId),
      asc(messageSubchunk.chunkIndex),
    ],
  });

const getSelectedSources = async (messageId: string) =>
  db.query.messageDocumentVersion.findMany({
    where: eq(messageDocumentVersion.projectMessageId, messageId),
    with: {
      documentVersion: {
        columns: {
          id: true,
          path: true,
          documentId: true,
        },
      },
    },
  });

async function assertMessageExists({
  messageId,
  sessionId,
  orgId,
  projectId,
  userId,
}: Props) {
  const [message] = await db
    .select({
      id: projectChatMessage.id,
    })
    .from(projectChatMessage)
    .where(
      and(
        eq(projectChatMessage.id, messageId),
        eq(chatSession.id, sessionId),
        eq(chatSession.orgId, orgId),
        eq(chatSession.projectId, projectId),
        eq(chatSession.userId, userId),
      ),
    )
    .leftJoin(
      chatSession,
      eq(projectChatMessage.chatSessionId, chatSession.id),
    );

  const messageExists = message?.id === messageId;
  if (!messageExists) throw new NotFoundError("Message not found");
}
