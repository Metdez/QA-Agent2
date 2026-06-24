import { db, user } from "@/db";
import { inArray } from "drizzle-orm";
import { createNotification } from "./notifications";

const CUSTOMER_SUCCESS_MANAGER_EMAILS = [
  "arthur@enlaye.com",
  "stamati@enlaye.com",
  "konrad@enlaye.com",
  "jordan@enlaye.com",
];

export type NotifyCustomerSuccessManagerProjectCreatedArgs = {
  project: { id: string; name: string };
  organization: { id: string; name: string };
};

/**
 * The recipient must exist in the user table with the configured email.
 * Notifications appear in the user's feed across all projects and orgs
 * (the feed is user-scoped; org/projectId are stored for context/links).
 */
export async function notifyCSProjectCreated(
  args: NotifyCustomerSuccessManagerProjectCreatedArgs,
): Promise<void> {
  const { project, organization } = args;

  const notifyUsers = await db.query.user.findMany({
    where: inArray(user.email, CUSTOMER_SUCCESS_MANAGER_EMAILS),
    columns: { id: true },
  });

  for (const notifyUser of notifyUsers) {
    await createNotification({
      userId: notifyUser.id,
      organizationId: organization.id,
      projectId: project.id,
      type: "PROJECT_CREATED",
      category: "STATUS_UPDATE",
      title: `New project in ${organization.name}`,
      body: `**${project.name}** was created.`,
      source: "enlaye",
      linkUrl: `/${organization.id}/${project.id}`,
    });
  }
}
