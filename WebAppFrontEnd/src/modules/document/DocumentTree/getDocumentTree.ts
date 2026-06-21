import { AddedFileStatus } from "@/db";
import type { DocumentIntegrationAccess } from "@/modules/document/documentIntegrationAccess/types";
import { isUploadingStale } from "@/modules/document/isUploadingStale";
import { TreeNode } from "@/utils/file-tree";
import { transformDocumentReferencesToTree } from "../transformDocumentReferencesToTree";
import { applyFilters, type FilterOptions } from "./applyFilters";
import { createDocumentOriginsBuilder } from "./origins/documentOriginsBuilder";
import { fetchDocuments, type ProjectDocument } from "./prepareDocumentTree";
import { type DocumentSource, type SimilarDocumentVersionRef } from "./types";

export { getDocumentTree };
export type { DocumentItem, DocumentTreeOutput };

export type DocumentTreeScopeOptions = {
  orgId: string;
  projectId: string;
  accessibleIntegrations?: DocumentIntegrationAccess;
};

type DocumentItem = {
  path: string;
  size: number;
  status: AddedFileStatus;
  isReady: boolean;
  error?: string;
  createdAt: Date;
  awsJobId?: string;
  isUploadStale?: boolean;

  documentVersions: {
    documentVersionId: string;
    documentId: string;
    origin: DocumentSource;
  }[];
  similarDocumentVersions: SimilarDocumentVersionRef[];
};

type DocumentTreeOutput = {
  files: TreeNode<DocumentItem>[];
  hasProcessingFiles: boolean;
};

const groupByPathAndFileId = (
  documents: ProjectDocument[],
): Map<string, ProjectDocument[]> => {
  const groupedDocuments = new Map<string, ProjectDocument[]>();

  for (const document of documents) {
    const currentVersion = document.currentVersion;
    if (!currentVersion) throw new Error("Current version not found");

    const file = currentVersion.file;
    const key = `${currentVersion.path}::${file.id}`;

    const group = groupedDocuments.get(key) ?? [];
    group.push(document);
    groupedDocuments.set(key, group);
  }

  return groupedDocuments;
};

const getDocumentTree = async ({
  scopeOptions,
  filterOptions,
}: {
  scopeOptions: DocumentTreeScopeOptions;
  filterOptions: FilterOptions;
}): Promise<DocumentTreeOutput> => {
  const { orgId, projectId, accessibleIntegrations } = scopeOptions;

  const projectDocuments = await fetchDocuments({
    orgId,
    projectId,
    accessibleIntegrations,
  });

  // We use all the documents from the project to build the sources for each document.
  // NOTE : If a project have hundreds of thousands of documents, this could
  // be a performance bottleneck. We could apply the filters first, then fetch all the
  // deduplicated documents at once based on the file ids from the filtered documents.
  const buildOrigins = await createDocumentOriginsBuilder(projectDocuments);

  const { filteredDocuments, prefix } = applyFilters(
    projectDocuments,
    filterOptions,
  );

  const files: DocumentItem[] = [];

  // group by path and file id so that each unique (path, fileId) pair
  // is represented once in the tree, aggregating all rows in the group
  const groupedDocuments = groupByPathAndFileId(filteredDocuments);

  // Reduce groupedDocuments to a list of DocumentItem
  for (const group of groupedDocuments.values()) {
    // all documents in the group share the same file id and path,
    // so we can take the first one as the representative for file metadata
    const representative = group[0];
    const representativeVersion = representative.currentVersion;
    if (!representativeVersion) throw new Error("Current version not found");

    const representativeFile = representativeVersion.file;

    // build per-version origins and similar paths for this (path, fileId) group
    const { documentVersions, similarDocumentVersions } =
      buildOrigins(representative);

    files.push({
      path: representativeVersion.path,
      status: representativeFile.status,
      createdAt: representativeFile.createdAt,
      size: representativeFile.size,
      error: representativeFile.error ?? undefined,
      isReady: representativeFile.status === "COMPLETE",
      isUploadStale:
        representativeFile.status === "UPLOADING"
          ? isUploadingStale(representativeFile.updatedAt)
          : undefined,

      documentVersions,
      similarDocumentVersions,
    });
  }

  const hasProcessingFiles = files.some(
    (f) => f.status === "PROCESSING" || f.status === "UPLOADING",
  );

  const tree = transformDocumentReferencesToTree(files, prefix);

  return {
    files: tree,
    hasProcessingFiles,
  };
};
