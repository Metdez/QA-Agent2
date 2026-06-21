import { authenticateUser } from "@/lib/auth";
import { getUnreadCount } from "@/modules/notifications";
import { NextResponse } from "next/server";

export async function GET() {
  const { userId } = await authenticateUser();
  const count = await getUnreadCount(userId);
  return NextResponse.json({ count });
}
