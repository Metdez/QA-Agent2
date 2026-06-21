export interface ProjectSummary {
  projectId: string;
  projectName: string;
  projectCreatedAt: Date;
  organizationName: string;
  orgId: string;
  addedFilesCount: number;
  chatSessionsCount: number;
  chatMessagesCount: number;
  eventsCount: number;
  notificationsCount: number;
  automationJobsCount: number;
}
