import { AddedFileStatus } from "@/db/schema";
import { ProjectDocument } from "./prepareDocumentTree";
import { SourceKind } from "./types";

export type { FilterOptions };

type FilterOptions = {
  path?: string;
  status?: AddedFileStatus;
  query?: string;
  source?: SourceKind;
};

export const applyFilters = (
  documents: ProjectDocument[],
  filterOptions: FilterOptions,
): { filteredDocuments: ProjectDocument[]; prefix?: string } => {
  const prefix =
    filterOptions.path && !filterOptions.path.endsWith("/")
      ? `${filterOptions.path}/`
      : filterOptions.path;

  const filteredDocuments = documents.filter((doc) => {
    const version = doc.currentVersion;

    if (!version) return false;

    if (prefix && !version.path.startsWith(prefix)) return false;
    if (filterOptions.status && version.file.status !== filterOptions.status)
      return false;

    if (
      filterOptions.query &&
      !version.path.toLowerCase().includes(filterOptions.query.toLowerCase())
    )
      return false;

    if (filterOptions.source === SourceKind.AUTODESK) {
      return !!doc.autodeskIntegrationId;
    }

    if (filterOptions.source === SourceKind.MICROSOFT) {
      return !!doc.microsoftIntegrationId;
    }

    if (filterOptions.source === SourceKind.ENLAYE) {
      return !doc.autodeskIntegrationId && !doc.microsoftIntegrationId;
    }

    return true;
  });

  return { filteredDocuments, prefix };
};
