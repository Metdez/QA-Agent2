"use server";

import { authenticateUser } from "@/lib/auth";
import { createNotification } from "@/modules/notifications/notifications";
import { getTranslations } from "next-intl/server";
import { z } from "zod/v4";

export { notifyIncompatibleFiles, notifyRejectedFiles };

const contextSchema = z.object({
  orgId: z.string(),
  projectId: z.string(),
});

const fileIssueSchema = z.object({
  name: z.string(),
  reason: z.string(),
});

const rejectedArgsSchema = z.tuple([contextSchema, z.array(fileIssueSchema)]);

const incompatibleArgsSchema = z.tuple([
  contextSchema,
  z.array(fileIssueSchema),
]);

/**
 * Server action to notify about rejected files (not uploaded at all)
 */
const notifyRejectedFiles = async (
  ...args: z.infer<typeof rejectedArgsSchema>
) => {
  const [context, rejectedFiles] = rejectedArgsSchema.parse(args);

  if (rejectedFiles.length === 0) return;

  const { user } = await authenticateUser();
  const t = await getTranslations("notifications.content");

  await createNotification({
    userId: user.id,
    organizationId: context.orgId,
    projectId: context.projectId,
    type: "FILES_REJECTED",
    severity: "WARNING",
    category: "STATUS_UPDATE",
    title: t("filesRejected"),
    body: rejectedFiles.map((f) => `- **${f.name}**: ${f.reason}`).join("\n"),
  });
};

/**
 * Server action to notify about incompatible files (uploaded but not processed)
 */
const notifyIncompatibleFiles = async (
  ...args: z.infer<typeof incompatibleArgsSchema>
) => {
  const [context, incompatibleFiles] = incompatibleArgsSchema.parse(args);

  if (incompatibleFiles.length === 0) return;

  const { user } = await authenticateUser();
  const t = await getTranslations("notifications.content");

  await createNotification({
    userId: user.id,
    organizationId: context.orgId,
    projectId: context.projectId,
    type: "FILES_INCOMPATIBLE",
    severity: "WARNING",
    category: "STATUS_UPDATE",
    title: t("filesIncompatible"),
    body: incompatibleFiles
      .map((f) => `- **${f.name}**: ${f.reason}`)
      .join("\n"),
  });
};
