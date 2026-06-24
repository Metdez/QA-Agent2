import { automationJob, db } from "@/db";
import { s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { listS3Files } from "@/lib/s3-utils";
import { getAutomationJobPrefix } from "@/modules/automations/orgAutomationS3";
import { DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { eq } from "drizzle-orm";
import { listAutomationJobsForProject } from "./listAutomationJobsForProject";

export { deleteAllAutomationJobsForProject, deleteAutomationJobById };

const deleteAutomationJobById = async ({
  jobId,
  orgId,
}: {
  jobId: string;
  orgId: string;
}): Promise<void> => {
  const files = await listS3Files(
    { name: config.AUTOMATIONS_BUCKET },
    getAutomationJobPrefix(orgId, jobId),
  );

  if (files.length > 0) {
    await s3Client.send(
      new DeleteObjectsCommand({
        Bucket: config.AUTOMATIONS_BUCKET,
        Delete: { Objects: files.map((file) => ({ Key: file })) },
      }),
    );
  }

  await db.delete(automationJob).where(eq(automationJob.id, jobId));
};

const deleteAllAutomationJobsForProject = async ({
  orgId,
  projectId,
}: {
  orgId: string;
  projectId: string;
}): Promise<void> => {
  const { jobs } = await listAutomationJobsForProject({ orgId, projectId });

  for (const job of jobs) {
    await deleteAutomationJobById({ jobId: job.id, orgId });
  }
};
