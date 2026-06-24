import { authenticateUser } from "@/lib/auth";
import {
  deleteAllRead,
  deleteNotifications,
  getLastSeen,
  getNotificationsFeed,
} from "@/modules/notifications";
import { NextResponse } from "next/server";

export async function GET() {
  const { userId } = await authenticateUser();

  const items = await getNotificationsFeed(userId, 50);
  const lastSeenAt = await getLastSeen(userId);

  return NextResponse.json({ items, lastSeenAt });
}

export async function DELETE(req: Request) {
  const { userId } = await authenticateUser();

  const { ids, deleteAllRead: deleteAllReadFlag } = await req
    .json()
    .catch(() => ({ ids: [] }));

  let removed: number;

  if (deleteAllReadFlag === true) {
    // Delete all read notifications
    removed = await deleteAllRead(userId);
  } else {
    // Delete specific notifications by IDs
    removed = await deleteNotifications(userId, Array.isArray(ids) ? ids : []);
  }

  return NextResponse.json({ removed });
}
