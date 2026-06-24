import { authorizeUser } from "@/lib/auth";
import type { AutomationListFilters } from "@/modules/automations/automationListFilters";
import { listAutomationJobsForProject } from "./listAutomationJobsForProject";

export { listAllProjectAutomationJobs };

const listAllProjectAutomationJobs = async ({
  orgId,
  projectId,
  filters,
}: {
  orgId: string;
  projectId: string;
  filters?: AutomationListFilters;
}) => {
  await authorizeUser(orgId);

  return listAutomationJobsForProject({
    orgId,
    projectId,
    filters,
  });
};
