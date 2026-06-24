import { chatSession, db } from "@/db";
import { and, eq } from "drizzle-orm";

type UpdateChatSessionParams = {
  orgId: string;
  projectId: string;
  chatSessionId: string;
  data: Partial<typeof chatSession.$inferInsert>;
};

const updateChatSession = async ({
  orgId,
  projectId,
  chatSessionId,
  data,
}: UpdateChatSessionParams) => {
  const [updatedSession] = await db
    .update(chatSession)
    .set(data)
    .where(
      and(
        eq(chatSession.orgId, orgId),
        eq(chatSession.projectId, projectId),
        eq(chatSession.id, chatSessionId),
      ),
    )
    .returning();

  return updatedSession;
};

export { updateChatSession };
