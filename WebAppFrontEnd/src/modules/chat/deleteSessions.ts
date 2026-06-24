import { chatSession, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq, inArray, isNull } from "drizzle-orm";

export const deleteSessions = async ({
  orgId,
  projectId,
  sessionIds,
}: {
  orgId: string;
  projectId: string;
  sessionIds: string[];
}) => {
  const { userId } = await authorizeUser(orgId);

  const result = await db
    .update(chatSession)
    .set({ deletedAt: new Date() })
    .where(
      and(
        inArray(chatSession.id, sessionIds),
        eq(chatSession.userId, userId),
        eq(chatSession.orgId, orgId),
        eq(chatSession.projectId, projectId),
        isNull(chatSession.deletedAt),
      ),
    );

  if (result.rowCount === 0) throw new NotFoundError("No sessions found");
  return { deleted: result.rowCount };
};
