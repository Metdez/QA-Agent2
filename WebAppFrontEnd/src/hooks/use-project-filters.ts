import { useMemo, useState } from "react";

export function useProjectFilters<
  T extends { name: string; projectStatus: string },
>(data: T[]) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "active" | "archived" | null
  >("active");

  const filteredData = useMemo(
    () =>
      data.filter(
        (project) =>
          project.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
          (statusFilter ? project.projectStatus === statusFilter : true),
      ),
    [data, searchTerm, statusFilter],
  );

  return {
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    filteredData,
  };
}
