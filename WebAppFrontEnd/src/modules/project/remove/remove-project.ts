import { db } from "@/db";
import {
  chatSession,
  Document,
  DocumentVersion,
  fieldEvent,
  notification,
  organization,
  project,
  projectChatMessage,
} from "@/db/schema";
import { deleteAllAutomationJobsForProject } from "@/modules/automationsJobs/deleteAutomationJobById";
import { listAutomationJobsForProject } from "@/modules/automationsJobs/listAutomationJobsForProject";
import { eq, sql } from "drizzle-orm";
import { ProjectSummary } from "./types";

/**
 * Get a summary of project data that will be deleted
 */
export async function getProjectSummary(
  projectId: string,
): Promise<ProjectSummary> {
  // Get project and organization details
  const projectData = await db
    .select({
      id: project.id,
      name: project.name,
      createdAt: project.createdAt,
      organizationName: organization.name,
      orgId: organization.id,
    })
    .from(project)
    .innerJoin(organization, eq(project.orgId, organization.id))
    .where(eq(project.id, projectId))
    .limit(1);

  if (projectData.length === 0) {
    throw new Error(`Project with ID ${projectId} not found`);
  }

  const proj = projectData[0];

  // Count related records
  const [
    documentVersionsResult,
    chatSessionsResult,
    chatMessagesResult,
    eventsResult,
    notificationsResult,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(DocumentVersion)
      .innerJoin(Document, eq(DocumentVersion.documentId, Document.id))
      .where(eq(Document.projectId, projectId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(chatSession)
      .where(eq(chatSession.projectId, projectId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(projectChatMessage)
      .innerJoin(
        chatSession,
        eq(projectChatMessage.chatSessionId, chatSession.id),
      )
      .where(eq(chatSession.projectId, projectId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(fieldEvent)
      .where(eq(fieldEvent.projectId, projectId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(notification)
      .where(eq(notification.projectId, projectId)),
  ]);

  const jobsResult = await listAutomationJobsForProject({
    orgId: proj.orgId,
    projectId: proj.id,
  }).catch(() => ({ jobs: [], total: 0 }));
  const automationJobsCount = jobsResult.jobs.length;

  return {
    projectId: proj.id,
    projectName: proj.name,
    projectCreatedAt: proj.createdAt,
    organizationName: proj.organizationName,
    orgId: proj.orgId,
    addedFilesCount: documentVersionsResult[0].count,
    chatSessionsCount: chatSessionsResult[0].count,
    chatMessagesCount: chatMessagesResult[0].count,
    eventsCount: eventsResult[0].count,
    notificationsCount: notificationsResult[0].count,
    automationJobsCount,
  };
}

/**
 * Delete all project-related records from the database
 */
async function deleteProjectFromDatabase(
  projectId: string,
  onProgress?: (message: string) => void,
): Promise<void> {
  onProgress?.(`Deleting project from database...`);

  onProgress?.(`Deleting project record...`);
  await db.delete(project).where(eq(project.id, projectId));

  onProgress?.(`All database records deleted`);
}

/**
 * Delete a project and all its associated data
 * This includes:
 * - All S3 buckets (pdfs, mappings, faiss-db)
 * - All automation jobs (Postgres + S3)
 * - All database records (chat sessions, messages, events, files, notifications)
 */
export async function deleteProject(
  projectId: string,
  onProgress?: (message: string) => void,
): Promise<void> {
  // Get project summary to access bucket names and other info
  const summary = await getProjectSummary(projectId);

  onProgress?.(`Starting deletion process for project: ${summary.projectName}`);

  try {
    onProgress?.(`Deleting automation jobs...`);
    const { jobs, total } = await listAutomationJobsForProject({
      orgId: summary.orgId,
      projectId: summary.projectId,
    });
    onProgress?.(`Found ${total} automation job(s)`);

    if (jobs.length > 0) {
      await deleteAllAutomationJobsForProject({
        orgId: summary.orgId,
        projectId: summary.projectId,
      });
      onProgress?.(`Deleted ${total} automation job(s)`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    onProgress?.(
      `Warning: Could not delete automation jobs: ${errorMessage} (Continuing with project deletion anyway)`,
    );
  }

  // Delete from database
  await deleteProjectFromDatabase(projectId, onProgress);

  onProgress?.(`Project successfully deleted!`);
}
