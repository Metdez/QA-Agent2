"use client";

import { getIntegrationLabels } from "@/app/api/orgs/[orgId]/projects/[projectId]/integrations/labels/api";
import { useQuery } from "@tanstack/react-query";

export { useIntegrationLabels };

const useIntegrationLabels = ({
  orgId,
  projectId,
}: {
  orgId: string;
  projectId: string;
}) =>
  useQuery({
    queryKey: ["integrationLabels", orgId, projectId],
    queryFn: () => getIntegrationLabels(orgId, projectId),
    select: (data) => data.labelsById,
  });
