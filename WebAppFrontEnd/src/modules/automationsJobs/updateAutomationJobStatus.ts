import { automationJob, db, type AutomationJobStatus } from "@/db";
import { NotFoundError } from "@/utils/api-errors";
import { eq } from "drizzle-orm";

export { updateAutomationJobStatus };
export type { AutomationJobStatusUpdate };

type AutomationJobStatusUpdate = {
  jobId: string;
  status: AutomationJobStatus;
};

const updateAutomationJobStatus = async ({
  jobId,
  status,
}: AutomationJobStatusUpdate) => {
  const result = await db
    .update(automationJob)
    .set({ status, updatedAt: new Date() })
    .where(eq(automationJob.id, jobId));

  if (result.rowCount === 0) {
    throw new NotFoundError("Automation job not found.");
  }

  return { success: true };
};
