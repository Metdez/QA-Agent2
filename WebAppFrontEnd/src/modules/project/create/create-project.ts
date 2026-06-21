import { db, project } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { notifyCSProjectCreated } from "@/modules/notifications/customerSuccess";
import { isProjectLimitReached } from "@/modules/project/isProjectLimitReached";
import { ForbiddenError } from "@/utils/api-errors";
import { count, eq } from "drizzle-orm";

export { createProject };
export default createProject;

type CreateProjectData = {
  projectFullName: string;
  projectNumber?: string;
  projectDisplayName: string;
  clientType?: string;
  address?: string;
  startDate?: Date | null;
  endDate?: Date | null;
  projectValue?: number | null;
  currency: "USD" | "EUR" | "CAD";
};

async function createProject(
  orgId: string,
  data: CreateProjectData,
): Promise<{ projectId: string }> {
  const { org } = await authorizeUser(orgId);

  const created = await db.transaction(async (tx) => {
    if (org.maxProjects !== null) {
      const [{ value: projectCount }] = await tx
        .select({ value: count() })
        .from(project)
        .where(eq(project.orgId, orgId));

      if (isProjectLimitReached(org.maxProjects, projectCount)) {
        throw new ForbiddenError(
          `Project limit reached (${org.maxProjects}). Please contact support to increase your limit.`,
        );
      }
    }

    const [inserted] = await tx
      .insert(project)
      .values([
        {
          orgId,
          name: data.projectFullName,
          displayName: data.projectDisplayName,
          projectNumber: data.projectNumber || null,
          clientType: data.clientType,
          address: data.address,
          startDate: data.startDate,
          endDate: data.endDate,
          value: data.projectValue,
          currency: data.currency,
        },
      ])
      .returning();

    return inserted;
  });

  await notifyCSProjectCreated({ project: created, organization: org });

  return { projectId: created.id };
}
