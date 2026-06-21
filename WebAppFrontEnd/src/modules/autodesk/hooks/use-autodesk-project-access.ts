import { hasProjectAccess } from "@/app/api/acc/api";
import { Project } from "@/db";
import { AutodeskSession } from "@/modules/autodesk/tokens/tokens-expiration";
import { useQuery } from "@tanstack/react-query";

export function useAutodeskProjectAccess(
  autodeskProjectId?: string,
  project?: Project,
  acc?: AutodeskSession,
) {
  return useQuery({
    queryKey: ["acc-project-access", autodeskProjectId, acc],
    queryFn: () => {
      if (!autodeskProjectId || !acc?.userId)
        throw new Error("orgId and projectId required");
      return hasProjectAccess(autodeskProjectId, acc.userId);
    },
    enabled: !!project && !!autodeskProjectId && !!acc,
    refetchInterval: 5 * 60 * 1000,
  });
}
