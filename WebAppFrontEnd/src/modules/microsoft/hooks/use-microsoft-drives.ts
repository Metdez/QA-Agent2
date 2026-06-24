import { getMicrosoftDrives } from "@/app/api/microsoft/api";
import { useQueries } from "@tanstack/react-query";

export const useMicrosoftDrives = (rows: { siteId: string }[]) => {
  return useQueries({
    queries: rows.map((row) => ({
      queryKey: ["microsoft", "drives", row.siteId] as const,
      queryFn: () => getMicrosoftDrives(row.siteId),
      enabled: Boolean(row.siteId),
    })),
  });
};
