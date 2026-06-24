import { useState, useMemo } from "react";

export function useTableSearch<T>(data: T[], searchField: keyof T) {
  const [searchTerm, setSearchTerm] = useState("");
  const filteredData = useMemo(
    () =>
      data.filter((item) =>
        String(item[searchField])
          .toLowerCase()
          .includes(searchTerm.toLowerCase()),
      ),
    [data, searchTerm, searchField],
  );

  return { searchTerm, setSearchTerm, filteredData };
}
