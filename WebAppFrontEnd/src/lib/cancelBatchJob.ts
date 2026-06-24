import { batchClient } from "@/lib/aws-clients";
import { serverLogger } from "@/lib/logs";
import {
  CancelJobCommand,
  DescribeJobsCommand,
  TerminateJobCommand,
} from "@aws-sdk/client-batch";

export const cancelBatchJob = async (jobId: string) => {
  const jobDescription = await batchClient.send(
    new DescribeJobsCommand({
      jobs: [jobId],
    }),
  );
  const jobStatus = jobDescription.jobs?.[0]?.status;
  if (!jobStatus) {
    serverLogger.error({ jobId }, "Batch job not found");
    return;
  }
  if (jobStatus === "RUNNING") {
    await batchClient.send(
      new TerminateJobCommand({
        jobId,
        reason: `Job terminated by user`,
      }),
    );
  } else if (
    ["PENDING", "RUNNABLE", "STARTING", "SUBMITTED"].includes(jobStatus)
  ) {
    await batchClient.send(
      new CancelJobCommand({
        jobId,
        reason: `Job cancelled by user`,
      }),
    );
  }
};
