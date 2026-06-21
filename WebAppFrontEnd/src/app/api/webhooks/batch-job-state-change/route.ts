import { db } from "@/db";
import { File } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { POST };

const bodySchema = z.object({
  jobId: z.string(),
  status: z.enum(["SUCCEEDED", "FAILED"]),
});

const statusMapping = {
  SUCCEEDED: "COMPLETE",
  FAILED: "ERROR",
} as const;

const POST = async (request: Request) => {
  const secret = request.headers.get("x-webhook-secret");
  if (!process.env.WEBHOOK_SECRET || secret !== process.env.WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = bodySchema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { jobId, status } = body.data;
  const newStatus = statusMapping[status];

  const result = await db
    .update(File)
    .set({ status: newStatus, updatedAt: new Date() })
    .where(eq(File.awsJobId, jobId))
    .returning({ id: File.id });

  if (result.length === 0) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true, fileId: result[0].id });
};
