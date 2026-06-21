import { authenticateUser } from "@/lib/auth";
import { markAllRead } from "@/modules/notifications";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { userId } = await authenticateUser();

  const { before } = await req.json().catch(() => ({}));
  const updated = await markAllRead(
    userId,
    before ? new Date(before) : undefined,
  );
  return NextResponse.json({ updated });
}
