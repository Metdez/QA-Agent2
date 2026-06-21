"use client";

import { getOrgAutomation } from "@/app/api/orgs/[orgId]/automations/api";
import { useQuery } from "@tanstack/react-query";

export { useOrgAutomation };

const useOrgAutomation = (orgId: string, automationId: string | undefined) =>
  useQuery({
    queryKey: ["orgAutomation", orgId, automationId],
    queryFn: () => getOrgAutomation(orgId, automationId!),
    enabled: Boolean(automationId),
  });
