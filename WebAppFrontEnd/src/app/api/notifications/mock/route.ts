import { db } from "@/db";
import { organization, project as projectTable } from "@/db/schema";
import { authenticateUser } from "@/lib/auth";
import {
  broadcastOrgUpdateByClerkMembers,
  broadcastProjectUpdateByClerkMembers,
  notifyApprovalRequired,
  notifyAutomationFailed,
  notifyImportCompleted,
  notifyImportFailed,
  notifyIssuesBatch,
  notifyPlatformTip,
} from "@/modules/notifications";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

// Helper function to validate UUID format
function isValidUUID(uuid: string): boolean {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

/** Supported mock actions (must match client). */
type MockAction =
  | "importFailed"
  | "importCompleted"
  | "issuesBatch"
  | "approvalRequired"
  | "automationFailed"
  | "platformTip"
  | "broadcastProject"
  | "broadcastOrg";

/** Runtime-validated body (simplified to only accept UUIDs). */
type MockBody = {
  action: MockAction;
  organizationId: string; // Must be a valid UUID
  projectId: string; // Must be a valid UUID
  count?: number;
  urgent?: boolean;
  title?: string;
  linkUrl?: string;
  reportId?: string;
  automationName?: string;
  reason?: string;
};

/**
 * Unified mock endpoint wiring all notification producers.
 * Uses the current authenticated user as the recipient when needed.
 */
export async function POST(req: Request) {
  const { userId } = await authenticateUser();

  const body = (await req.json()) as unknown;
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const {
    action,
    organizationId,
    projectId,
    count = 6,
    urgent = false,
    title = "Demo notification",
    linkUrl,
    reportId = "report-001",
    automationName = "Demo Automation",
    reason = "Mock reason",
  } = body as MockBody;

  if (!organizationId || !projectId) {
    return NextResponse.json(
      {
        error:
          "organizationId and projectId are required and must be valid UUIDs",
      },
      { status: 400 },
    );
  }

  // Validate UUID format
  if (!isValidUUID(organizationId)) {
    return NextResponse.json(
      { error: `Invalid organizationId format: ${organizationId}` },
      { status: 400 },
    );
  }

  if (!isValidUUID(projectId)) {
    return NextResponse.json(
      { error: `Invalid projectId format: ${projectId}` },
      { status: 400 },
    );
  }

  // Verify organization exists
  const orgExists = await db.query.organization.findFirst({
    where: eq(organization.id, organizationId),
  });
  if (!orgExists) {
    return NextResponse.json(
      { error: `Organization ${organizationId} not found` },
      { status: 404 },
    );
  }

  // Verify project exists and belongs to the organization
  const projExists = await db.query.project.findFirst({
    where: and(
      eq(projectTable.id, projectId),
      eq(projectTable.orgId, organizationId),
    ),
  });
  if (!projExists) {
    return NextResponse.json(
      {
        error: `Project ${projectId} not found in organization ${organizationId}`,
      },
      { status: 404 },
    );
  }

  switch (action) {
    case "importFailed":
      await notifyImportFailed({ userId, organizationId, projectId, reason });
      break;

    case "importCompleted":
      await notifyImportCompleted({ userId, organizationId, projectId });
      break;

    case "issuesBatch":
      await notifyIssuesBatch({ userId, organizationId, projectId, count });
      break;

    case "approvalRequired":
      await notifyApprovalRequired({
        userId,
        organizationId,
        projectId,
        reportId,
        title,
      });
      break;

    case "automationFailed":
      await notifyAutomationFailed({
        userId,
        organizationId,
        projectId,
        automationName,
        reason,
        urgent,
        linkUrl,
      });
      break;

    case "platformTip":
      await notifyPlatformTip({
        userId,
        organizationId,
        projectId,
        title,
        linkUrl,
        body: reason,
      });
      break;

    case "broadcastProject":
      await broadcastProjectUpdateByClerkMembers({
        organizationId,
        projectId,
        title,
        linkUrl,
      });
      break;

    case "broadcastOrg":
      await broadcastOrgUpdateByClerkMembers({
        organizationId,
        projectId,
        title,
        linkUrl,
      });
      break;

    default:
      return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
