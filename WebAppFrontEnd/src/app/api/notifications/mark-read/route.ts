import { authenticateUser } from "@/lib/auth";
import { markRead } from "@/modules/notifications";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { userId } = await authenticateUser();

  const { ids } = await req.json().catch(() => ({ ids: [] }));
  const updated = await markRead(userId, Array.isArray(ids) ? ids : []);
  return NextResponse.json({ updated });
}
