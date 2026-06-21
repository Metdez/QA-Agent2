import { authorizeUser } from "@/lib/auth";
import { listAutomationJobsForProject } from "./listAutomationJobsForProject";

export { listProjectAutomationJobs };

const listProjectAutomationJobs = async ({
  orgId,
  projectId,
  automationId,
}: {
  orgId: string;
  projectId: string;
  automationId: string;
}) => {
  await authorizeUser(orgId);

  const { jobs } = await listAutomationJobsForProject({
    orgId,
    projectId,
    automationId,
  });

  return { jobs };
};
