import { Document, DocumentVersion, automationJob, db } from "@/db";
import { NotFoundError } from "@/utils/api-errors";
import { and, eq, inArray } from "drizzle-orm";

export {
  getAutomationJobFileVersionMappings,
  getAutomationJobFileVersionMappingsForJob,
};
export type { AutomationJobFileVersionMapping };

type AutomationJobFileVersionMapping = {
  fileId: string;
  versionId: string;
  documentId: string;
  path: string;
};

const getAutomationJobFileVersionMappings = async ({
  orgId,
  projectId,
  selectedFileVersionIds,
}: {
  orgId: string;
  projectId: string;
  selectedFileVersionIds: string[];
}): Promise<AutomationJobFileVersionMapping[]> => {
  if (selectedFileVersionIds.length === 0) return [];

  const fileVersions = await db
    .select({
      versionId: DocumentVersion.id,
      documentId: DocumentVersion.documentId,
      path: DocumentVersion.path,
      fileId: DocumentVersion.fileId,
    })
    .from(DocumentVersion)
    .innerJoin(Document, eq(DocumentVersion.documentId, Document.id))
    .where(
      and(
        inArray(DocumentVersion.id, selectedFileVersionIds),
        eq(Document.orgId, orgId),
        eq(Document.projectId, projectId),
      ),
    );

  return fileVersions.map((row) => ({
    fileId: row.fileId,
    versionId: row.versionId,
    documentId: row.documentId,
    path: row.path,
  }));
};

const getAutomationJobFileVersionMappingsForJob = async ({
  orgId,
  jobId,
}: {
  orgId: string;
  jobId: string;
}) => {
  const [job] = await db
    .select({
      projectId: automationJob.projectId,
      selectedFiles: automationJob.selectedFiles,
    })
    .from(automationJob)
    .where(and(eq(automationJob.id, jobId), eq(automationJob.orgId, orgId)))
    .limit(1);

  if (!job) throw new NotFoundError("Automation job not found");

  return getAutomationJobFileVersionMappings({
    orgId,
    projectId: job.projectId,
    selectedFileVersionIds: job.selectedFiles,
  });
};
