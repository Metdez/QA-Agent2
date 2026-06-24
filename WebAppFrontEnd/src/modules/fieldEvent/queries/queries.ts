import { db, fieldEvent } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { and, eq } from "drizzle-orm";

export type FieldEventInsert = Omit<
  typeof fieldEvent.$inferInsert,
  "orgId" | "projectId" | "userId"
>;

export type FieldEventUpdate = Partial<
  Omit<typeof fieldEvent.$inferInsert, "userId">
>;

export { deleteFieldEvent, findFieldEvent, insertFieldEvent, patchFieldEvent };

const insertFieldEvent = async (
  context: { orgId: string; projectId: string },
  fieldEventInput: FieldEventInsert,
): Promise<typeof fieldEvent.$inferSelect> => {
  const { userId } = await authorizeUser(context.orgId);
  const [createdFieldEvent] = await db
    .insert(fieldEvent)
    .values({
      ...fieldEventInput,
      ...context,
      userId,
    })
    .returning();
  if (!createdFieldEvent) throw new Error("Insert did not return field event");
  return createdFieldEvent;
};

const patchFieldEvent = async (
  context: { eventId: string; orgId: string; projectId: string },
  fieldEventInput: FieldEventUpdate,
) => {
  const { userId } = await authorizeUser(context.orgId);
  const [updatedFieldEvent] = await db
    .update(fieldEvent)
    .set(fieldEventInput)
    .where(
      and(
        eq(fieldEvent.id, context.eventId),
        eq(fieldEvent.orgId, context.orgId),
        eq(fieldEvent.projectId, context.projectId),
        eq(fieldEvent.userId, userId),
      ),
    )
    .returning();
  return updatedFieldEvent;
};

const deleteFieldEvent = async (context: {
  eventId: string;
  orgId: string;
  projectId: string;
}) => {
  const result = await db
    .delete(fieldEvent)
    .where(
      and(
        eq(fieldEvent.id, context.eventId),
        eq(fieldEvent.orgId, context.orgId),
        eq(fieldEvent.projectId, context.projectId),
      ),
    );

  return result.rowCount ?? 0;
};

const findFieldEvent = async (
  orgId: string,
  projectId: string,
  eventId: string,
) => {
  return await db.query.fieldEvent.findFirst({
    where: (fieldEvent, { eq, and }) =>
      and(
        eq(fieldEvent.id, eventId),
        eq(fieldEvent.orgId, orgId),
        eq(fieldEvent.projectId, projectId),
      ),
  });
};
