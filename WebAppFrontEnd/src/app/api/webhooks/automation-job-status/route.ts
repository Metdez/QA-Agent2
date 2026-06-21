import { automationJob, automationJobStatus, db } from "@/db";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod/v4";

export { POST };

const bodySchema = z.object({
  jobId: z.uuid(),
  status: z.enum(automationJobStatus.enumValues),
});

const POST = async (request: Request) => {
  const secret = request.headers.get("x-webhook-secret");
  if (!process.env.WEBHOOK_SECRET || secret !== process.env.WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = bodySchema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { jobId: awsBatchJobId, status } = body.data;

  const result = await db
    .update(automationJob)
    .set({ status, updatedAt: new Date() })
    .where(eq(automationJob.awsBatchJobId, awsBatchJobId));

  if (result.rowCount === 0) {
    return NextResponse.json(
      { error: "Automation job not found" },
      { status: 404 },
    );
  }

  return NextResponse.json({ success: true });
};
