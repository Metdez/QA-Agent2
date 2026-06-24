import { db } from "@/db";
import { serverLogger } from "@/lib/logs";
import { stripMarkdown } from "@/lib/text-formatter";
import {
  notification,
  notificationCategory,
  notificationSeverity,
  user,
  userPushSubscription,
} from "@/db/schema";
import { config } from "@/lib/config";
import { and, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import webPush from "web-push";

// VAPID Configuration
webPush.setVapidDetails(
  "mailto:hello@enlaye.com",
  config.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  config.VAPID_PRIVATE_KEY!,
);

async function sendWebPushNotification(
  subscription: webPush.PushSubscription,
  payload: { title: string; body?: string | null; linkUrl?: string | null },
) {
  const notificationPayload = {
    title: payload.title,
    body: payload.body ? stripMarkdown(payload.body) : payload.body,
    icon: "/images/EnlayeLogoPWA.svg",
    ...(payload.linkUrl ? { linkUrl: payload.linkUrl } : {}),
  };

  await webPush.sendNotification(
    subscription,
    JSON.stringify(notificationPayload),
  );
}

// Uppercase enum literal types exported for reuse
export type Severity = (typeof notificationSeverity.enumValues)[number]; // "INFO" | "WARNING" | "URGENT"
export type Category = (typeof notificationCategory.enumValues)[number]; // "REVIEW_REQUIRED" | "STATUS_UPDATE" | "PLATFORM_UPDATE" | "TIPS"
export type NotificationRow = typeof notification.$inferSelect;

function isCategory(s: string): s is Category {
  return (
    s === "REVIEW_REQUIRED" ||
    s === "STATUS_UPDATE" ||
    s === "PLATFORM_UPDATE" ||
    s === "TIPS"
  );
}

function isSeverity(s: string): s is Severity {
  return s === "INFO" || s === "WARNING" || s === "URGENT";
}

// Preferences shape
type Prefs = {
  mutedCategories: Category[];
  minSeverity?: Severity | null;
};

// Safer JSON-ish type for meta payloads
type Json = null | string | number | boolean | Json[] | { [key: string]: Json };

/**
 * Map a minimum severity to a set of allowed severities (inclusive).
 * This avoids raw SQL CASE expressions and stays fully typed in Drizzle.
 *
 * @param min - Minimum severity selected by the user; `null` means "any".
 * @returns An array of allowed severities or `null` if no threshold is set.
 */
function severitiesAtOrAbove(min?: Severity | null): Severity[] | null {
  if (!min) return null;
  switch (min) {
    case "INFO":
      return ["INFO", "WARNING", "URGENT"];
    case "WARNING":
      return ["WARNING", "URGENT"];
    case "URGENT":
      return ["URGENT"];
    default:
      return null;
  }
}

/**
 * Read current notification preferences for a user.
 *
 * @param userId - Authenticated user's ID.
 * @returns Preferences object with muted categories and optional min severity.
 */
export async function getPreferences(userId: string): Promise<Prefs> {
  const row = await db.query.user.findFirst({
    where: eq(user.id, userId),
    columns: {
      notificationMutedCategories: true,
      notificationMinSeverity: true,
    },
  });
  const rawCategories = row?.notificationMutedCategories ?? [];
  const mutedCategories = Array.isArray(rawCategories)
    ? rawCategories.filter(isCategory)
    : [];
  const rawSeverity = row?.notificationMinSeverity ?? null;
  const minSeverity =
    rawSeverity !== null && isSeverity(rawSeverity) ? rawSeverity : null;
  return { mutedCategories, minSeverity };
}

/**
 * Upsert (create or update) notification preferences for a user.
 * Values are sanitized against enum sets before persisting.
 *
 * @param userId - Authenticated user's ID.
 * @param input  - Preferences payload with `mutedCategories` and `minSeverity`.
 * @returns The normalized preferences that were stored.
 */
export async function upsertPreferences(
  userId: string,
  input: { mutedCategories: string[]; minSeverity: string | null },
): Promise<Prefs> {
  const mutedCategories = (input.mutedCategories ?? []).filter(isCategory);

  const minSeverity: Severity | null =
    input.minSeverity && isSeverity(input.minSeverity)
      ? input.minSeverity
      : null;

  const now = new Date();
  await db
    .update(user)
    .set({
      notificationMutedCategories: mutedCategories,
      notificationMinSeverity: minSeverity,
      notificationPreferencesUpdatedAt: now,
      // Set created date if this is the first time setting preferences
      notificationPreferencesCreatedAt: sql`COALESCE(${user.notificationPreferencesCreatedAt}, ${now})`,
    })
    .where(eq(user.id, userId));

  return {
    mutedCategories,
    minSeverity,
  };
}

/**
 * Return subset of userIds that exist in our local `user` table.
 *
 * @param userIds - Candidate recipients.
 * @returns Array of userIds that exist in our `user` table.
 */
async function getExistingUserIds(userIds: string[]): Promise<string[]> {
  const unique = Array.from(new Set(userIds)).filter(Boolean);
  if (unique.length === 0) return [];
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(inArray(user.id, unique));
  return rows.map((r) => r.id);
}

/**
 * Send web push notifications to all active subscriptions for a list of userIds.
 * Handles disabling subscriptions on 404/410 errors.
 *
 * @param userIds - Array of userIds to notify.
 * @param payload - Notification payload.
 */
async function sendWebPushToUserIds(
  userIds: string[],
  payload: { title: string; body?: string | null; linkUrl?: string | null },
) {
  if (userIds.length === 0) return;

  const subs = await db
    .select({
      subId: userPushSubscription.id,
      endpoint: userPushSubscription.endpoint,
      p256dh: userPushSubscription.p256dh,
      auth: userPushSubscription.auth,
      uid: userPushSubscription.userId,
    })
    .from(userPushSubscription)
    .where(
      and(
        inArray(userPushSubscription.userId, userIds),
        eq(userPushSubscription.isActive, true),
      ),
    );

  type ErrorWithStatusCode = Error & {
    statusCode?: number;
    status?: number;
  };

  function hasStatusCode(e: unknown): e is ErrorWithStatusCode {
    return e instanceof Error && ("statusCode" in e || "status" in e);
  }

  for (const s of subs) {
    const subscription: webPush.PushSubscription = {
      endpoint: s.endpoint,
      keys: { p256dh: s.p256dh, auth: s.auth },
    };
    try {
      await sendWebPushNotification(subscription, payload);
    } catch (e) {
      const code = hasStatusCode(e) ? (e.statusCode ?? e.status) : undefined;
      if (code === 404 || code === 410) {
        await db
          .update(userPushSubscription)
          .set({ isActive: false, disabledAt: new Date() })
          .where(eq(userPushSubscription.id, s.subId));
      } else {
        const err = e instanceof Error ? e : new Error(String(e));
        serverLogger.warn({ err }, "WebPush send error");
      }
    }
  }
}

/**
 * Insert a new notification for a single user using internal UUID.
 * Optimized version that skips the Clerk ID lookup.
 *
 * ## Multi-language Support
 *
 * Notifications are NOT automatically translated. The `title` and `body` content
 * should be provided in the appropriate language at creation time based on the
 * user's locale preference (if needed). The notification system stores and displays
 * content exactly as provided.
 *
 * ## Markdown Support
 *
 * The `body` field supports **markdown formatting** including:
 * - **Bold text**: `**bold**`
 * - *Italic text*: `*italic*`
 * - Bullet lists: Use `- item` for each line
 * - Numbered lists: Use `1. item` for each line
 * - Links: `[text](url)`
 * - Code: `` `code` ``
 *
 * Example body with bullet points:
 * ```
 * body: files.map(f => `- **${f.name}**: ${f.reason}`).join("\n")
 * ```
 *
 * @param input.userId - user id (UUID)
 * @returns Created notification row or null if failed
 */
export async function createNotification(input: {
  userId: string;
  organizationId: string;
  projectId: string;
  type: string;
  severity?: Severity;
  category?: Category;
  title: string;
  body?: string | null;
  linkUrl?: string | null;
  source?: string | null;
  meta?: Json;
}): Promise<NotificationRow | null> {
  const [row] = await db
    .insert(notification)
    .values({
      userId: input.userId,
      organizationId: input.organizationId,
      projectId: input.projectId,
      type: input.type,
      severity: input.severity ?? "INFO",
      category: input.category ?? "STATUS_UPDATE",
      title: input.title,
      body: input.body ?? null,
      linkUrl: input.linkUrl ?? null,
      source: input.source ?? null,
      meta: input.meta ?? null,
    })
    .returning();

  await sendWebPushToUserIds([row.userId], {
    title: row.title,
    body: row.body,
    linkUrl: row.linkUrl,
  });

  return row;
}

/**
 * Batch insert notifications for many recipients.
 * Recipients missing from `user` table are silently skipped.
 *
 * ## Multi-language Support
 *
 * Like `createNotification()`, this function does NOT automatically translate
 * notification content. Provide the title and body in the appropriate language
 * at creation time. All recipients will receive the same content.
 *
 * ## Markdown Support
 *
 * The `body` field supports markdown formatting. See `createNotification()` for details.
 *
 * @param args.recipients - Array of userIds to notify.
 * @param args.payload    - Notification payload common to all recipients.
 * @returns Array of created notification rows (may be empty).
 */
export async function createNotificationFanout(args: {
  recipients: string[];
  payload: {
    organizationId: string;
    projectId: string;
    type: string;
    severity: Severity;
    category: Category;
    title: string;
    body?: string | null;
    linkUrl?: string | null;
    source?: string | null;
    meta?: Json;
  };
}): Promise<NotificationRow[]> {
  const { recipients, payload } = args;
  if (recipients.length === 0) return [];

  const userIds = await getExistingUserIds(recipients);
  if (userIds.length === 0) return [];

  const rows = userIds.map((id) => ({
    userId: id,
    organizationId: payload.organizationId,
    projectId: payload.projectId,
    type: payload.type,
    severity: payload.severity,
    category: payload.category,
    title: payload.title,
    body: payload.body ?? null,
    linkUrl: payload.linkUrl ?? null,
    source: payload.source ?? null,
    meta: payload.meta ?? null,
  }));

  const notifications = await db.insert(notification).values(rows).returning();

  await sendWebPushToUserIds(userIds, {
    title: payload.title,
    body: payload.body,
    linkUrl: payload.linkUrl,
  });

  return notifications;
}

/**
 * Build a Drizzle `where` expression that applies user preferences.
 * - Filters OUT muted categories (NOT IN).
 * - Filters BY minimum severity (IN set derived from threshold).
 *
 * @param userId - Authenticated user's ID.
 * @param prefs  - Preferences to apply.
 * @returns Composed Drizzle condition expression.
 */
function buildWhereWithPrefs(userId: string, prefs: Prefs) {
  const conds = [eq(notification.userId, userId)];

  // muted categories → NOT IN (...)
  if (prefs.mutedCategories.length > 0) {
    conds.push(sql`${notification.category} NOT IN ${prefs.mutedCategories}`);
  }

  // minimum severity threshold → IN (...)
  const allowedSeverities = severitiesAtOrAbove(prefs.minSeverity);
  if (allowedSeverities) {
    conds.push(inArray(notification.severity, allowedSeverities));
  }

  return and(...conds);
}

/**
 * Get notifications feed for the user (sorted by `createdAt DESC`)
 * with preferences applied (muted categories and min severity).
 *
 * @param userId - Authenticated user's ID.
 * @param limit  - Max number of rows to return (default: 50).
 * @returns List of notification rows.
 */
export async function getNotificationsFeed(
  userId: string,
  limit = 50,
): Promise<NotificationRow[]> {
  const prefs = await getPreferences(userId);
  const whereClause = buildWhereWithPrefs(userId, prefs);

  return db
    .select()
    .from(notification)
    .where(whereClause)
    .orderBy(sql`${notification.createdAt} DESC`)
    .limit(limit);
}

/**
 * Compute unread count (badge) for the user with preferences applied.
 * Unread = `readAt` IS NULL.
 *
 * @param userId - Authenticated user's ID.
 * @returns Number of unread notifications after filtering.
 */
export async function getUnreadCount(userId: string): Promise<number> {
  const prefs = await getPreferences(userId);
  const whereClause = buildWhereWithPrefs(userId, prefs);
  const unreadClause = and(whereClause, isNull(notification.readAt));

  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(notification)
    .where(unreadClause);

  return result[0]?.count || 0;
}

/**
 * Mark a specific list of notifications as read for the user.
 * This is an explicit user action, so preferences are not applied here.
 *
 * @param userId - Authenticated user's ID.
 * @param ids    - Array of notification IDs to mark as read.
 * @returns Number of rows updated.
 */
export async function markRead(userId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;

  const result = await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(eq(notification.userId, userId), inArray(notification.id, ids)));

  return result.rowCount || 0;
}

/**
 * Mark all notifications as read for the user.
 * If `before` is provided, marks only rows with `createdAt <= before`.
 * (Global action; if you need "visible only", build a separate endpoint
 *  using `buildWhereWithPrefs` to mirror current filters.)
 *
 * @param userId - Authenticated user's ID.
 * @param before - Optional cutoff timestamp.
 * @returns Number of rows updated.
 */
export async function markAllRead(
  userId: string,
  before?: Date,
): Promise<number> {
  const conditions = [
    eq(notification.userId, userId),
    isNull(notification.readAt),
  ];
  if (before) {
    conditions.push(lte(notification.createdAt, before));
  }

  const result = await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(...conditions));

  return result.rowCount || 0;
}

/**
 * Update `lastSeenAt` timestamp when the user opens the notifications UI.
 * Used to power "What you missed" classification on the client.
 *
 * @param userId - Authenticated user's ID.
 * @param at     - Timestamp to store (defaults to now).
 * @returns The timestamp that was persisted.
 */
export async function touchSeen(
  userId: string,
  at = new Date(),
): Promise<Date> {
  await db
    .update(user)
    .set({ notificationLastSeenAt: at })
    .where(eq(user.id, userId));
  return at;
}

/**
 * Read the latest `lastSeenAt` for the user (or `null` if never set).
 *
 * @param userId - Authenticated user's ID.
 * @returns Timestamp of the last time the user opened the notifications UI.
 */
export async function getLastSeen(userId: string): Promise<Date | null> {
  const row = await db.query.user.findFirst({
    where: eq(user.id, userId),
    columns: {
      notificationLastSeenAt: true,
    },
  });
  return row?.notificationLastSeenAt || null;
}

/**
 * Permanently delete specific notifications owned by the user.
 *
 * @param userId - Authenticated user's ID.
 * @param ids    - Notification IDs to remove.
 * @returns Number of rows deleted.
 */
export async function deleteNotifications(
  userId: string,
  ids: string[],
): Promise<number> {
  if (ids.length === 0) return 0;

  const result = await db
    .delete(notification)
    .where(and(eq(notification.userId, userId), inArray(notification.id, ids)));

  return result.rowCount || 0;
}

/**
 * Permanently delete all READ notifications for the user.
 *
 * @param userId - Authenticated user's ID.
 * @returns Number of rows deleted.
 */
export async function deleteAllRead(userId: string): Promise<number> {
  const result = await db
    .delete(notification)
    .where(
      and(
        eq(notification.userId, userId),
        sql`${notification.readAt} IS NOT NULL`,
      ),
    );

  return result.rowCount || 0;
}
