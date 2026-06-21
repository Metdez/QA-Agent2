"use client";

import type { AddedFileStatus } from "@/db/schema";
import { createContext, useContext, useState } from "react";
import { useDebounce } from "use-debounce";
import { SourceKind } from "../document/DocumentTree/types";

export { DocumentFiltersProvider, useDocumentFilters };

const DocumentFiltersContext = createContext<{
  status?: AddedFileStatus;
  setStatus: (status?: AddedFileStatus) => void;
  source?: SourceKind;
  setSource: (source?: SourceKind) => void;
  search: string;
  setSearch: (value: string) => void;
  query: string;
} | null>(null);

const DocumentFiltersProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [status, setStatus] = useState<AddedFileStatus>();
  const [source, setSource] = useState<SourceKind>();
  const [search, setSearch] = useState("");
  const [query] = useDebounce(search, 500);

  return (
    <DocumentFiltersContext.Provider
      value={{ status, setStatus, source, setSource, search, setSearch, query }}
    >
      {children}
    </DocumentFiltersContext.Provider>
  );
};

const useDocumentFilters = () => {
  const filters = useContext(DocumentFiltersContext);
  if (!filters) throw new Error("Missing DocumentFiltersProvider");
  return filters;
};
