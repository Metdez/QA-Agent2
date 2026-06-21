import { chatSession, db, projectChatMessage } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq } from "drizzle-orm";

export type UpdateMessageData = {
  feedback?: "POSITIVE" | "NEGATIVE" | null;
};

export const updateMessage = async ({
  orgId,
  projectId,
  sessionId,
  messageId,
  data,
}: {
  orgId: string;
  projectId: string;
  sessionId: string;
  messageId: string;
  /** Please make sure this object only has allowed properties. */
  data: UpdateMessageData;
}) => {
  const { userId } = await authorizeUser(orgId);

  // Verify session ownership
  const [chat] = await db
    .select()
    .from(chatSession)
    .where(
      and(
        eq(chatSession.userId, userId),
        eq(chatSession.id, sessionId),
        eq(chatSession.projectId, projectId),
        eq(chatSession.orgId, orgId),
      ),
    );

  if (!chat) throw new NotFoundError("Session not found");

  await db
    .update(projectChatMessage)
    .set(data)
    .where(
      and(
        eq(projectChatMessage.chatSessionId, sessionId),
        eq(projectChatMessage.id, messageId),
      ),
    );
};
