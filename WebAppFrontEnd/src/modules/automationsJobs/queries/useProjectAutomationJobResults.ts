"use client";

import { getProjectAutomationJobResults } from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import { useQuery } from "@tanstack/react-query";

export { useProjectAutomationJobResults };

const useProjectAutomationJobResults = (
  orgId: string,
  projectId: string,
  automationId: string,
  jobId: string,
) =>
  useQuery({
    queryKey: [
      "projectAutomationJobResults",
      orgId,
      projectId,
      automationId,
      jobId,
    ],
    queryFn: () =>
      getProjectAutomationJobResults(orgId, projectId, automationId, jobId),
  });
