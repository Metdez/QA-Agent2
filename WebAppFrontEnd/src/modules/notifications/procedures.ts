import { db } from "@/db";
import { organization, project } from "@/db/schema";
import { and, eq, or } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { clerk } from "./clerk";
import {
  createNotification,
  createNotificationFanout,
  type Category,
  type Severity,
} from "./notifications";
import { extractPublicMetadata, extractRole, extractUserId } from "./schemas";

/**
 * Convert a technical error code into a human-friendly title.
 * Example: "IMPORT_FAILED" -> "Import failed"
 */
function humanizeErrorName(name: string): string {
  return name
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

/**
 * Emit an error notification.
 */
export async function notifyError(params: {
  userId: string;
  organizationId: string;
  projectId: string;
  name: string;
  message?: string;
  stack?: string | null;
  metadata?: Record<string, unknown>;
  linkUrl?: string | null;
  severity?: Severity;
  category?: Category;
  title?: string;
}): Promise<void> {
  await createNotification({
    userId: params.userId,
    organizationId: params.organizationId,
    projectId: params.projectId,
    type: params.name,
    severity: params.severity ?? "WARNING",
    category: params.category ?? "STATUS_UPDATE",
    title: params.title ?? `${humanizeErrorName(params.name)} in project`,
    body: params.message ?? null,
    linkUrl: params.linkUrl ?? null,
    source: "enlaye",
  });
}

/** Convenience: emit an "import failed" error and notification. */
export async function notifyImportFailed(input: {
  userId: string;
  organizationId: string;
  projectId: string;
  jobId?: string;
  reason?: string;
  stack?: string | null;
}) {
  const t = await getTranslations("notifications.content");

  return notifyError({
    userId: input.userId,
    organizationId: input.organizationId,
    projectId: input.projectId,
    name: "IMPORT_FAILED",
    message: input.reason ?? t("importFailedMessage"),
    stack: input.stack ?? null,
    metadata: { jobId: input.jobId ?? null },
    linkUrl: null, // Will be filled by frontend based on org/project
    severity: "WARNING",
    category: "STATUS_UPDATE",
    title: t("importFailed"),
  });
}

/** Convenience: emit a generic job/automation failure. */
export async function notifyAutomationFailed(input: {
  userId: string;
  organizationId: string;
  projectId: string;
  automationName: string;
  runId?: string;
  reason?: string;
  urgent?: boolean;
  linkUrl?: string;
  stack?: string | null;
}) {
  const t = await getTranslations("notifications.content");

  return notifyError({
    userId: input.userId,
    organizationId: input.organizationId,
    projectId: input.projectId,
    name: "AUTOMATION_FAILED",
    message: input.reason ?? `${input.automationName} failed.`,
    stack: input.stack ?? null,
    metadata: {
      automationName: input.automationName,
      runId: input.runId ?? null,
    },
    linkUrl: input.linkUrl ?? null,
    severity: input.urgent ? "URGENT" : "WARNING",
    category: "STATUS_UPDATE",
    title: t("automationFailed", { automationName: input.automationName }),
  });
}

export async function notifyImportCompleted(input: {
  userId: string;
  organizationId: string;
  projectId: string;
  sourceJobId?: string;
}) {
  const t = await getTranslations("notifications.content");

  return createNotification({
    userId: input.userId,
    organizationId: input.organizationId,
    projectId: input.projectId,
    type: "IMPORT_COMPLETED",
    severity: "INFO",
    category: "STATUS_UPDATE",
    title: t("importCompleted"),
    linkUrl: null, // Will be filled by frontend
    source: "autodesk",
    meta: { jobId: input.sourceJobId ?? null },
  });
}

export async function notifyIssuesBatch(input: {
  userId: string;
  organizationId: string;
  projectId: string;
  count: number;
}) {
  const t = await getTranslations("notifications.content");

  return createNotification({
    userId: input.userId,
    organizationId: input.organizationId,
    projectId: input.projectId,
    type: "ISSUE_CREATED_BATCH",
    severity: "INFO",
    category: "STATUS_UPDATE",
    title: t("issuesBatch", { count: input.count }),
    linkUrl: null, // Will be filled by frontend
    source: "autodesk",
    meta: { count: input.count },
  });
}

export async function notifyApprovalRequired(input: {
  userId: string;
  organizationId: string;
  projectId: string;
  reportId: string;
  title?: string;
}) {
  const t = await getTranslations("notifications.content");

  return createNotification({
    userId: input.userId,
    organizationId: input.organizationId,
    projectId: input.projectId,
    type: "REPORT_APPROVAL_REQUIRED",
    severity: "URGENT",
    category: "REVIEW_REQUIRED",
    title: input.title ?? t("approvalRequired"),
    linkUrl: null, // Will be filled by frontend
    source: "enlaye",
    meta: { reportId: input.reportId },
  });
}

export async function notifyPlatformTip(input: {
  userId: string;
  organizationId: string;
  projectId: string;
  title: string;
  linkUrl?: string;
  body?: string;
  severity?: Severity;
  category?: Extract<Category, "PLATFORM_UPDATE" | "TIPS">;
}) {
  return createNotification({
    userId: input.userId,
    organizationId: input.organizationId,
    projectId: input.projectId,
    type: "PLATFORM_TIP",
    severity: input.severity ?? "INFO",
    category: input.category ?? "TIPS",
    title: input.title,
    body: input.body ?? null,
    linkUrl: input.linkUrl ?? null,
    source: "enlaye",
  });
}

/**
 * Resolve organization UUID from Clerk organization ID
 * @param clerkOrgId Clerk organization ID (e.g., "org_123")
 * @returns Internal organization UUID or null
 */
export async function resolveOrgIdByClerkId(
  clerkOrgId: string,
): Promise<string | null> {
  const org = await db.query.organization.findFirst({
    where: eq(organization.clerkId, clerkOrgId),
  });
  return org?.id || null;
}

/**
 * Resolve project UUID from organization UUID and project name
 * @param organizationId Internal organization UUID
 * @param projectName Project name/display name
 * @returns Internal project UUID or null
 */
export async function resolveProjectIdByName(
  organizationId: string,
  projectName: string,
): Promise<string | null> {
  const proj = await db.query.project.findFirst({
    where: and(
      eq(project.orgId, organizationId),
      or(eq(project.name, projectName), eq(project.displayName, projectName)),
    ),
  });
  return proj?.id || null;
}

/**
 * List userIds of members in a Clerk organization (paginated).
 * @param clerkOrgId Clerk org ID
 * @param role Optional filter by org role (e.g. "org:admin")
 */
export async function listOrgMemberUserIds(
  clerkOrgId: string,
  role?: string,
): Promise<string[]> {
  const userIds: string[] = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const response = await clerk.organizations.getOrganizationMembershipList({
      organizationId: clerkOrgId,
      limit,
      offset,
    });

    for (const membership of response.data) {
      if (role && extractRole(membership) !== role) continue;
      const userId = extractUserId(membership);
      if (userId) userIds.push(userId);
    }

    if (
      response.data.length < limit ||
      (response.totalCount && offset + limit >= response.totalCount)
    ) {
      break;
    }
    offset += limit;
  }

  return userIds;
}

/**
 * Fetch userIds of org members attached to a given project based on membership `publicMetadata`.
 * - publicMetadata.projects: string[]
 * - publicMetadata.projectRoles[projectName]: "viewer" | "member" | "pm" | "admin"
 */
async function listProjectMemberUserIdsFromClerkMeta(
  clerkOrgId: string,
  projectName: string,
  minProjectRole?: "viewer" | "member" | "pm" | "admin",
): Promise<string[]> {
  const userIds: string[] = [];
  let offset = 0;
  const limit = 100;

  const roleHierarchy = ["viewer", "member", "pm", "admin"];
  const minRoleIndex = minProjectRole
    ? roleHierarchy.indexOf(minProjectRole)
    : -1;

  while (true) {
    const response = await clerk.organizations.getOrganizationMembershipList({
      organizationId: clerkOrgId,
      limit,
      offset,
    });

    for (const membership of response.data) {
      const userId = extractUserId(membership);
      if (!userId) continue;

      const metadata = extractPublicMetadata(membership);
      if (!metadata) continue;

      // Check if user is assigned to this project
      const isAssignedToProject =
        metadata.projects?.includes(projectName) ||
        Object.keys(metadata.projectRoles || {}).includes(projectName);

      if (!isAssignedToProject) continue;

      // Check role if specified
      if (minProjectRole && metadata.projectRoles?.[projectName]) {
        const userRoleIndex = roleHierarchy.indexOf(
          metadata.projectRoles[projectName],
        );
        if (userRoleIndex === -1 || userRoleIndex < minRoleIndex) continue;
      }

      userIds.push(userId);
    }

    if (
      response.data.length < limit ||
      (response.totalCount && offset + limit >= response.totalCount)
    ) {
      break;
    }
    offset += limit;
  }

  return userIds;
}

/**
 * Broadcast to all members of a project in an organization (based on Clerk membership metadata).
 * Fallback: if no project members found, send to all org members.
 */
export async function broadcastProjectUpdateByClerkMembers(input: {
  organizationId: string;
  projectId: string;
  title: string;
  linkUrl?: string;
  category?: Category;
  severity?: Severity;
}) {
  // Get organization and project details
  const org = await db.query.organization.findFirst({
    where: eq(organization.id, input.organizationId),
  });
  if (!org) throw new Error(`Organization ${input.organizationId} not found`);

  const proj = await db.query.project.findFirst({
    where: eq(project.id, input.projectId),
  });
  if (!proj) throw new Error(`Project ${input.projectId} not found`);

  // Try to get project members from Clerk metadata
  let recipients = await listProjectMemberUserIdsFromClerkMeta(
    org.clerkId,
    proj.name,
  );

  // Fallback to all org members if no project members found
  if (recipients.length === 0) {
    recipients = await listOrgMemberUserIds(org.clerkId);
  }

  if (recipients.length === 0) return [];

  return createNotificationFanout({
    recipients,
    payload: {
      organizationId: input.organizationId,
      projectId: input.projectId,
      type: "PROJECT_UPDATE",
      severity: input.severity ?? "INFO",
      category: input.category ?? "STATUS_UPDATE",
      title: input.title,
      linkUrl: input.linkUrl ?? null,
      source: "enlaye",
    },
  });
}

/**
 * Broadcast to all organization members (optionally by org role).
 */
export async function broadcastOrgUpdateByClerkMembers(input: {
  organizationId: string;
  projectId?: string; // Optional - for scoping
  title: string;
  linkUrl?: string;
  role?: string;
  category?: Extract<Category, "PLATFORM_UPDATE" | "TIPS">;
  severity?: Severity;
}) {
  // Get organization details
  const org = await db.query.organization.findFirst({
    where: eq(organization.id, input.organizationId),
  });
  if (!org) throw new Error(`Organization ${input.organizationId} not found`);

  const recipients = await listOrgMemberUserIds(org.clerkId, input.role);
  if (recipients.length === 0) return [];

  // Use first project if not specified
  let projectId = input.projectId;
  if (!projectId) {
    const firstProject = await db.query.project.findFirst({
      where: eq(project.orgId, input.organizationId),
    });
    projectId = firstProject?.id;
  }
  if (!projectId)
    throw new Error(
      `No project found for organization ${input.organizationId}`,
    );

  return createNotificationFanout({
    recipients,
    payload: {
      organizationId: input.organizationId,
      projectId,
      type: "ORG_UPDATE",
      severity: input.severity ?? "INFO",
      category: input.category ?? "PLATFORM_UPDATE",
      title: input.title,
      linkUrl: input.linkUrl ?? null,
      source: "enlaye",
    },
  });
}
