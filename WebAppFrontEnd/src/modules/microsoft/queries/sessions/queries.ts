import { db } from "@/db";
import { microsoftSession } from "@/db/schema";
import { eq } from "drizzle-orm";

export const getMicrosoftSession = async (userId: string) =>
  await db.query.microsoftSession.findFirst({
    where: eq(microsoftSession.userId, userId),
  });

export const insertMicrosoftSession = async (
  userId: string,
  accessToken: string,
  refreshToken: string,
  expiresAt: Date,
) =>
  await db
    .insert(microsoftSession)
    .values({
      userId,
      accessToken,
      refreshToken,
      expiresAt,
    })
    .onConflictDoUpdate({
      target: microsoftSession.userId,
      set: {
        accessToken,
        refreshToken,
        expiresAt,
        updatedAt: new Date(),
      },
    });

export const updateMicrosoftSession = async (
  userId: string,
  accessToken: string,
  refreshToken: string,
  expiresAt: Date,
) =>
  await db
    .update(microsoftSession)
    .set({
      accessToken,
      refreshToken,
      expiresAt,
      updatedAt: new Date(),
    })
    .where(eq(microsoftSession.userId, userId));

export const deleteMicrosoftSession = async (userId: string) =>
  await db.delete(microsoftSession).where(eq(microsoftSession.userId, userId));
