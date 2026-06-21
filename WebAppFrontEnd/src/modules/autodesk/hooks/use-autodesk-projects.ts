import { fetchAutodeskProjects } from "@/app/api/acc/api";
import { useQuery } from "@tanstack/react-query";

type UseAutodeskProjectsOptions = { enabled?: boolean };

export const useAutodeskProjects = (
  hubId?: string,
  options?: UseAutodeskProjectsOptions,
) => {
  return useQuery({
    queryKey: ["acc-projects", hubId],
    queryFn: () => fetchAutodeskProjects(hubId),
    enabled: options?.enabled ?? true,
  });
};
