import type { ProjectDocument } from "../prepareDocumentTree";
import {
  DocumentSource,
  SimilarDocumentVersionRef,
  SourceKind,
} from "../types";

export {
  buildOriginsForDocument as buildSourcesForDocument,
  createDocumentOriginsBuilder,
};

const getDocumentOrigin = (document: ProjectDocument): DocumentSource => {
  if (document.autodeskIntegrationId) {
    return {
      kind: SourceKind.AUTODESK,
      integrationId: document.autodeskIntegrationId,
    };
  }

  if (document.microsoftIntegrationId) {
    return {
      kind: SourceKind.MICROSOFT,
      integrationId: document.microsoftIntegrationId,
    };
  }

  return {
    kind: SourceKind.ENLAYE,
  };
};

const groupByFileId = (
  projectDocuments: ProjectDocument[],
): Map<string, ProjectDocument[]> => {
  const projectDocumentsByFileId = new Map<string, ProjectDocument[]>();

  for (const document of projectDocuments) {
    const version = document.currentVersion;
    if (!version) continue;

    const fileId = version.file.id;
    const existing = projectDocumentsByFileId.get(fileId);

    if (existing) {
      existing.push(document);
    } else {
      projectDocumentsByFileId.set(fileId, [document]);
    }
  }

  return projectDocumentsByFileId;
};

/** Prepares labels once per tree, then returns a sync function to build sources per document. */
const createDocumentOriginsBuilder = async (
  projectDocuments: ProjectDocument[],
): Promise<
  (document: ProjectDocument) => {
    documentVersions: {
      documentVersionId: string;
      documentId: string;
      origin: DocumentSource;
    }[];
    similarDocumentVersions: SimilarDocumentVersionRef[];
  }
> => {
  const groupedDocuments = groupByFileId(projectDocuments);
  return (document: ProjectDocument) =>
    buildOriginsForDocument({
      document,
      groupedDocuments,
    });
};

const buildOriginsForDocument = ({
  document,
  groupedDocuments,
}: {
  document: ProjectDocument;
  groupedDocuments: Map<string, ProjectDocument[]>;
}): {
  documentVersions: {
    documentVersionId: string;
    documentId: string;
    origin: DocumentSource;
  }[];
  similarDocumentVersions: SimilarDocumentVersionRef[];
} => {
  const version = document.currentVersion;
  if (!version) return { documentVersions: [], similarDocumentVersions: [] };

  const fileId = version.file.id;
  const currentPath = version.path;

  const deduplicatedDocuments = groupedDocuments.get(fileId) ?? [];

  // Exact matches are documents with the same file id and the same path.
  const exactMatches = deduplicatedDocuments.filter(
    (d) => d.currentVersion?.path === currentPath,
  );

  // Similar matches are documents with the same file id and different path.
  const similarMatches = deduplicatedDocuments.filter(
    (d) => d.currentVersion?.path !== currentPath,
  );

  const buildDocumentVersions = (
    matches: ProjectDocument[],
  ): {
    documentVersionId: string;
    documentId: string;
    origin: DocumentSource;
  }[] => {
    return matches
      .filter((d) => d.currentVersion !== null)
      .map((d) => {
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const v = d.currentVersion!;

        return {
          documentId: v.documentId,
          documentVersionId: v.id,
          origin: getDocumentOrigin(d),
        };
      });
  };

  const buildSimilarDocumentVersions = (
    matches: ProjectDocument[],
  ): SimilarDocumentVersionRef[] => {
    const paths = matches
      .map((d) => d.currentVersion?.path)
      .filter((p): p is string => Boolean(p));

    const uniquePaths = Array.from(new Set(paths));

    return uniquePaths.map((path) => ({ path }));
  };

  return {
    documentVersions: buildDocumentVersions(exactMatches),
    similarDocumentVersions: buildSimilarDocumentVersions(similarMatches),
  };
};
