import { db, userPushSubscription } from "@/db";
import { authenticateUser } from "@/lib/auth";
import { getPreferences, upsertPreferences } from "@/modules/notifications";
import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

async function isPushEnabled(userId: string) {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(userPushSubscription)
    .where(
      and(
        eq(userPushSubscription.userId, userId),
        eq(userPushSubscription.isActive, true),
      ),
    );
  return count > 0;
}

export async function GET() {
  const { userId } = await authenticateUser();

  const prefs = await getPreferences(userId);

  const pushEnabled = await isPushEnabled(userId);

  return NextResponse.json({
    mutedCategories: prefs.mutedCategories,
    minSeverity: prefs.minSeverity,
    pushEnabled,
  });
}

export async function PUT(req: Request) {
  const { userId } = await authenticateUser();

  const body = await req.json().catch(() => ({}));
  const mutedCategories = Array.isArray(body.mutedCategories)
    ? body.mutedCategories
    : [];
  const minSeverity = body.minSeverity ?? null;

  const prefs = await upsertPreferences(userId, {
    mutedCategories,
    minSeverity,
  });

  const pushEnabled = await isPushEnabled(userId);

  return NextResponse.json({
    ok: true,
    ...prefs,
    pushEnabled,
  });
}
