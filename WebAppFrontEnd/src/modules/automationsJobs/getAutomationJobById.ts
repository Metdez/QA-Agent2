import { automation, automationJob, db } from "@/db";
import type { AutomationJob, AutomationType } from "@/db/schema";
import { authorizeUser } from "@/lib/auth";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq, isNull } from "drizzle-orm";

export { getAutomationJobById };
export type { AutomationJobDetail };

type AutomationJobDetail = AutomationJob & {
  automationTitle: string;
  automationType: AutomationType;
  automationDescription: string;
};

const getAutomationJobById = async ({
  orgId,
  projectId,
  jobId,
}: {
  orgId: string;
  projectId: string;
  jobId: string;
}): Promise<AutomationJobDetail> => {
  await authorizeUser(orgId);

  const [row] = await db
    .select({
      job: automationJob,
      automationTitle: automation.title,
      automationType: automation.type,
      automationDescription: automation.description,
    })
    .from(automationJob)
    .innerJoin(automation, eq(automationJob.automationId, automation.id))
    .where(
      and(
        eq(automationJob.id, jobId),
        eq(automationJob.orgId, orgId),
        eq(automationJob.projectId, projectId),
        isNull(automation.deletedAt),
      ),
    )
    .limit(1);

  if (!row) throw new NotFoundError("Job not found");

  const { job, automationTitle, automationType, automationDescription } = row;
  return { ...job, automationTitle, automationType, automationDescription };
};
