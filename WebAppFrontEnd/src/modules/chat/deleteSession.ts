import { chatSession, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq, isNull } from "drizzle-orm";

export const deleteSession = async ({
  orgId,
  projectId,
  sessionId,
}: {
  orgId: string;
  projectId: string;
  sessionId: string;
}) => {
  const { userId } = await authorizeUser(orgId);

  const result = await db
    .update(chatSession)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(chatSession.id, sessionId),
        eq(chatSession.userId, userId),
        eq(chatSession.orgId, orgId),
        eq(chatSession.projectId, projectId),
        isNull(chatSession.deletedAt),
      ),
    );

  if (result.rowCount === 0) throw new NotFoundError("Session not found");
};
