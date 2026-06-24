"use client";

import SearchInput from "@/components/shared/search-input";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { useDebouncedCallback } from "use-debounce";

interface ProjectFiltersProps {
  searchPlaceholder: string;
  initialSearch?: string;
  initialStatus?: string;
}

export function ProjectFilters({
  searchPlaceholder,
  initialSearch = "",
}: ProjectFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchValue, setSearchValue] = useState(initialSearch);

  const updateURL = useDebouncedCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams);

      Object.entries(updates).forEach(([key, value]) => {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      });

      router.push(`?${params.toString()}`, { scroll: false });
    },
    10,
  );

  const handleSearchChange = useCallback(
    (search: string) => {
      setSearchValue(search);
      updateURL({ search: search || null });
    },
    [updateURL],
  );

  return (
    <>
      <SearchInput
        searchTerm={searchValue}
        setSearchTerm={handleSearchChange}
        placeholder={searchPlaceholder}
      />
    </>
  );
}
