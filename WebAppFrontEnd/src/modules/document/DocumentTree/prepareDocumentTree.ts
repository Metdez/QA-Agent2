import { db } from "@/db";
import { documentWhereForIntegrationAccess } from "@/modules/document/documentIntegrationAccess/documentWhereForIntegrationAccess";
import type { DocumentIntegrationAccess } from "@/modules/document/documentIntegrationAccess/types";
import { and, eq, isNull } from "drizzle-orm";

export { fetchDocuments, groupDocumentsByFileId };

export type { ProjectDocument };

const fetchDocuments = async ({
  orgId,
  projectId,
  accessibleIntegrations,
}: {
  orgId: string;
  projectId: string;
  accessibleIntegrations?: DocumentIntegrationAccess;
}) => {
  return db.query.Document.findMany({
    where: (table) => {
      const parts = [
        eq(table.orgId, orgId),
        eq(table.projectId, projectId),

        isNull(table.deletedAt),
      ];

      if (accessibleIntegrations) {
        const where = documentWhereForIntegrationAccess(
          table,
          accessibleIntegrations,
        );

        if (where) {
          parts.push(where);
        }
      }

      return and(...parts)!;
    },
    with: { currentVersion: { with: { file: true } } },
  });
};

type ProjectDocument = Awaited<ReturnType<typeof fetchDocuments>>[number];

const groupDocumentsByFileId = (
  documents: ProjectDocument[],
): Map<string, ProjectDocument[]> => {
  const documentsByFileId = new Map<string, ProjectDocument[]>();
  for (const doc of documents) {
    const version = doc.currentVersion;
    if (!version) throw new Error("Current version not found");
    const fileId = version.file.id;

    const groupForFile = documentsByFileId.get(fileId) ?? [];
    groupForFile.push(doc);
    documentsByFileId.set(fileId, groupForFile);
  }
  return documentsByFileId;
};
