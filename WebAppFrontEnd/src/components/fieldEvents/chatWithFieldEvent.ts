"use server";

import { chatSession, db, projectChatMessage } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { buildProjectUrl } from "@/lib/navigation";
import { redirect } from "next/navigation";

export const chatWithFieldEvent = async ({
  fieldEventId,
}: {
  fieldEventId: string;
}) => {
  const fieldEvent = await db.query.fieldEvent.findFirst({
    where: (fe, { eq }) => eq(fe.id, fieldEventId),
  });
  if (!fieldEvent) {
    throw new Error("Field event not found");
  }
  const { orgId, projectId, title, description, synthesis } = fieldEvent;
  if (!synthesis) throw new Error("Chat message not found");

  const { userId } = await authorizeUser(orgId);
  const [projectChatSession] = await db
    .insert(chatSession)
    .values({
      orgId,
      projectId,
      userId,
      name: title,
      type: "PROJECT",
    })
    .returning();
  // add a concatenation of userNotes and userTranscript as the input, and analysis.synthesis as a chatMessage

  await db.insert(projectChatMessage).values({
    chatSessionId: projectChatSession.id,
    query: description,
    response: synthesis,
  });

  // redirect to the chat session

  redirect(
    buildProjectUrl({
      orgId,
      projectId,
      path: `/ProjectChat/${projectChatSession.id}`,
    }),
  );
};
