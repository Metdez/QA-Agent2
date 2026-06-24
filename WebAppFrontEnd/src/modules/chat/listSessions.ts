import { chatSession, db, projectChatMessage } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { and, desc, eq, isNull, max } from "drizzle-orm";

const listSessions = async ({
  orgId,
  projectId,
}: {
  orgId: string;
  projectId: string;
}) => {
  const { userId } = await authorizeUser(orgId);

  const latestMessageSubquery = db
    .select({
      chatSessionId: projectChatMessage.chatSessionId,
      maxDate: max(projectChatMessage.createdAt).as("maxDate"),
    })
    .from(projectChatMessage)
    .groupBy(projectChatMessage.chatSessionId)
    .as("latestMessageSubquery");

  const sessions = await db
    .select({
      id: chatSession.id,
      name: chatSession.name,
      createdAt: chatSession.createdAt,
      isStarred: chatSession.isStarred,
      latestMessageDate: latestMessageSubquery.maxDate,
    })
    .from(chatSession)
    .leftJoin(
      latestMessageSubquery,
      eq(latestMessageSubquery.chatSessionId, chatSession.id),
    )
    .where(
      and(
        eq(chatSession.orgId, orgId),
        eq(chatSession.userId, userId),
        eq(chatSession.projectId, projectId),
        isNull(chatSession.deletedAt),
      ),
    )
    .orderBy(desc(latestMessageSubquery.maxDate));
  return sessions;
};

export { listSessions };
