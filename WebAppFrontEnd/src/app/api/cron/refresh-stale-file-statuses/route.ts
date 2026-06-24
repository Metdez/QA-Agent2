import { db } from "@/db";
import { File } from "@/db/schema";
import { batchClient } from "@/lib/aws-clients";
import { DescribeJobsCommand, JobStatus } from "@aws-sdk/client-batch";
import { and, eq, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";

export { POST };

const statusMapping: Partial<Record<JobStatus, "COMPLETE" | "ERROR">> = {
  SUCCEEDED: "COMPLETE",
  FAILED: "ERROR",
};

function* batchArray<T>(arr: T[], batchSize: number): Generator<T[]> {
  for (let i = 0; i < arr.length; i += batchSize) {
    yield arr.slice(i, i + batchSize);
  }
}

const POST = async (request: Request) => {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const processingFiles = await db
    .select({ id: File.id, awsJobId: File.awsJobId })
    .from(File)
    .where(and(eq(File.status, "PROCESSING"), isNotNull(File.awsJobId)));

  if (processingFiles.length === 0) {
    return NextResponse.json({ updated: 0 });
  }

  const notNull = <T>(value: T | null): value is T => value !== null;

  const jobIds = processingFiles.map((f) => f.awsJobId).filter(notNull);
  const jobStatusById = new Map<string, JobStatus>();

  for (const batch of batchArray(jobIds, 100)) {
    const { jobs } = await batchClient.send(
      new DescribeJobsCommand({ jobs: batch }),
    );
    if (jobs)
      for (const job of jobs) {
        if (job.jobId && job.status) jobStatusById.set(job.jobId, job.status);
      }
  }

  let updated = 0;

  for (const file of processingFiles) {
    if (!file.awsJobId) continue;
    const awsStatus = jobStatusById.get(file.awsJobId);
    if (!awsStatus) continue;
    const newStatus = statusMapping[awsStatus];
    if (!newStatus) continue;

    await db
      .update(File)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(eq(File.id, file.id));

    updated++;
  }

  return NextResponse.json({ updated });
};
