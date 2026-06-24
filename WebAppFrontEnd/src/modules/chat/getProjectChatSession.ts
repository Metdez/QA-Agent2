import { chatSession, db, projectChatMessage } from "@/db";
import { NotFoundError } from "@/utils/api-errors";
import { and, asc, eq, isNull } from "drizzle-orm";

export { getProjectChatSession };

const getProjectChatSession = async ({
  orgId,
  projectId,
  chatId,
  userId,
}: {
  orgId: string;
  projectId: string;
  chatId: string;
  userId: string;
}) => {
  const session = await db.query.chatSession.findFirst({
    where: and(
      eq(chatSession.id, chatId),
      eq(chatSession.orgId, orgId),
      eq(chatSession.projectId, projectId),
      isNull(chatSession.deletedAt),
      eq(chatSession.userId, userId),
    ),
    columns: {
      id: true,
    },
    with: {
      projectChatMessages: {
        columns: {
          chatSessionId: false,
        },
        with: {
          messageDocumentVersions: {
            columns: { documentVersionId: true },
          },
        },
        orderBy: asc(projectChatMessage.createdAt),
      },
    },
  });

  if (!session) throw new NotFoundError("Session not found");

  return session;
};
