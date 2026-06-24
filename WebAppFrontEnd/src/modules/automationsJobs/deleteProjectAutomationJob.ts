import { automationJob, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq } from "drizzle-orm";
import { deleteAutomationJobById } from "./deleteAutomationJobById";

export { deleteProjectAutomationJob };

const deleteProjectAutomationJob = async ({
  orgId,
  jobId,
}: {
  orgId: string;
  jobId: string;
}) => {
  await authorizeUser(orgId);

  const [job] = await db
    .select({ id: automationJob.id })
    .from(automationJob)
    .where(and(eq(automationJob.id, jobId), eq(automationJob.orgId, orgId)))
    .limit(1);

  if (!job) {
    throw new NotFoundError("Job not found");
  }

  await deleteAutomationJobById({ jobId, orgId });

  return { success: true as const };
};
