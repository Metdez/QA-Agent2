#!/usr/bin/env -S node --env-file=.env.local
import { db, user } from "@/db";
import { getAllUsersFromOrg } from "@/lib/auth";
import {
  createNotification,
  createNotificationFanout,
  touchSeen,
} from "@/modules/notifications";
import "dotenv/config";
import { eq } from "drizzle-orm";

const USER_ID = process.env.SEED_USER_ID ?? "";
const ORG_ID = process.env.SEED_ORG_ID ?? ""; // UUID for organization
const PROJECT_ID = process.env.SEED_PROJECT_ID ?? ""; // UUID for project

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set in the environment variables.\n Hint: try running the script with --env-file=.env",
  );
}

async function ensureUser() {
  const existing = await db.query.user.findFirst({
    where: eq(user.id, USER_ID),
  });
  if (!existing) {
    console.log("No user existing, update env variables!");
    return;
  } else {
    console.log("• user exists:", USER_ID);
  }
}

async function seedSingleNotification() {
  const notification = await createNotification({
    userId: USER_ID,
    organizationId: ORG_ID,
    projectId: PROJECT_ID,
    type: "SINGLE_NOTIFICATION",
    severity: "INFO",
    category: "STATUS_UPDATE",
    title: "Single Notification Example",
    body: "This is a single notification created for testing.",
    linkUrl: `/${ORG_ID}/${PROJECT_ID}/example-link`,
    source: "system",
    meta: {},
  });

  if (notification) {
    console.log("✓ single notification created:", notification.id);
  } else {
    console.log("✗ failed to create single notification");
  }
}

async function seedFanoutNotifications() {
  const recipients = await getAllUsersFromOrg(ORG_ID);
  const notifications = await createNotificationFanout({
    recipients,
    payload: {
      organizationId: ORG_ID,
      projectId: PROJECT_ID,
      type: "FANOUT_NOTIFICATION",
      severity: "INFO",
      category: "STATUS_UPDATE",
      title: "Fanout Notification Example",
      body: "This is a fanout notification sent to multiple recipients.",
      linkUrl: `/${ORG_ID}/${PROJECT_ID}/fanout-link`,
      source: "system",
      meta: {},
    },
  });

  if (notifications.length > 0) {
    console.log(
      "✓ fanout notifications created:",
      notifications.map((n) => n.id),
    );
  } else {
    console.log("✗ failed to create fanout notifications");
  }
}

async function seedLastSeen() {
  const at = new Date(Date.now() - 12 * 60 * 60 * 1000); // 12 hours ago
  await touchSeen(USER_ID, at);
  console.log("✓ lastSeenAt set:", at.toISOString());
}

async function main() {
  if (!ORG_ID || !PROJECT_ID) {
    console.error(
      "SEED_ORG_ID and SEED_PROJECT_ID environment variables are required",
    );
    process.exit(1);
  }

  console.log("Seeding for:", { USER_ID, ORG_ID, PROJECT_ID });

  await ensureUser();
  await seedSingleNotification();
  await seedFanoutNotifications();
  await seedLastSeen();

  console.log("✅ Seed done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
