import { getMicrosoftSites } from "@/app/api/microsoft/api";
import { useQuery } from "@tanstack/react-query";

export function useMicrosoftSites() {
  return useQuery({
    queryKey: ["microsoft-sites"],
    queryFn: () => getMicrosoftSites(),
  });
}
