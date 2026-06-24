import { autodeskSession, db } from "@/db";
import { eq } from "drizzle-orm";

const getAutodeskSession = async (userId: string) =>
  await db.query.autodeskSession.findFirst({
    where: eq(autodeskSession.userId, userId),
  });

const insertAutodeskSession = async (
  userId: string,
  accessToken: string,
  refreshToken: string,
  expiresAt: Date,
) =>
  db
    .insert(autodeskSession)
    .values({
      userId,
      accessToken,
      refreshToken,
      expiresAt,
    })
    .onConflictDoUpdate({
      target: autodeskSession.userId,
      set: {
        accessToken,
        refreshToken,
        expiresAt,
        updatedAt: new Date(),
      },
    });

const updateAutodeskSession = async (
  userId: string,
  accessToken: string,
  refreshToken: string,
  expiresAt: Date,
) =>
  await db
    .update(autodeskSession)
    .set({
      accessToken,
      refreshToken,
      expiresAt,
      updatedAt: new Date(),
    })
    .where(eq(autodeskSession.userId, userId));

const deleteAutodeskSession = async (userId: string) =>
  await db.delete(autodeskSession).where(eq(autodeskSession.userId, userId));

export {
  deleteAutodeskSession,
  getAutodeskSession,
  insertAutodeskSession,
  updateAutodeskSession,
};
