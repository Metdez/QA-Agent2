import { db } from "@/db";
import { userPushSubscription } from "@/db/schema";
import { authenticateUser } from "@/lib/auth";
import { serverLogger } from "@/lib/logs";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { userId } = await authenticateUser();

  try {
    const { deviceId, subscription, userAgent } = await req.json();

    if (!deviceId) {
      return NextResponse.json(
        { ok: false, error: "Missing deviceId" },
        { status: 400 },
      );
    }

    if (
      !subscription?.endpoint ||
      !subscription?.keys?.p256dh ||
      !subscription?.keys?.auth
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid subscription payload" },
        { status: 400 },
      );
    }

    const now = new Date();

    await db
      .insert(userPushSubscription)
      .values({
        userId,
        deviceId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent: userAgent ?? null,
        isActive: true,
        lastSeenAt: now,
      })
      .onConflictDoUpdate({
        target: [userPushSubscription.userId, userPushSubscription.deviceId],
        set: {
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          isActive: true,
          lastSeenAt: now,
          disabledAt: null,
          userAgent: userAgent ?? null,
        },
      });

    return NextResponse.json({ ok: true });
  } catch (err) {
    serverLogger.error({ err }, "push/subscribe POST error");
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const { userId } = await authenticateUser();

  const deviceId = await req.json();
  if (!deviceId) {
    return NextResponse.json(
      { ok: false, error: "missing_device_id" },
      { status: 400 },
    );
  }

  try {
    await db
      .update(userPushSubscription)
      .set({ isActive: false, disabledAt: new Date() })
      .where(
        and(
          eq(userPushSubscription.userId, userId),
          eq(userPushSubscription.deviceId, deviceId),
        ),
      );

    return NextResponse.json({ ok: true });
  } catch (err) {
    serverLogger.error({ err }, "push/subscribe DELETE error");
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 },
    );
  }
}
