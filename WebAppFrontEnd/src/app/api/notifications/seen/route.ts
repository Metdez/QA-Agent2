import { authenticateUser } from "@/lib/auth";
import { touchSeen } from "@/modules/notifications";
import { NextResponse } from "next/server";

export async function POST() {
  const { userId } = await authenticateUser();

  const at = await touchSeen(userId);
  return NextResponse.json({ lastSeenAt: at.toISOString() });
}
