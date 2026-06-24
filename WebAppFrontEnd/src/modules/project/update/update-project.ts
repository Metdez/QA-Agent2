import { db, project } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { and, eq } from "drizzle-orm";

export { updateProject };

export type UpdateProjectData = {
  projectFullName: string;
  projectDisplayName: string;
  projectNumber?: string;
  clientType?: string;
  address?: string;
  startDate?: Date | null;
  endDate?: Date | null;
  projectValue?: number | null;
  currency: "USD" | "EUR" | "CAD";
};

async function updateProject(
  orgId: string,
  projectId: string,
  data: UpdateProjectData,
): Promise<void> {
  await authorizeUser(orgId);

  await db
    .update(project)
    .set({
      name: data.projectFullName,
      displayName: data.projectDisplayName,
      projectNumber: data.projectNumber || null,
      clientType: data.clientType || null,
      address: data.address || null,
      startDate: data.startDate ?? null,
      endDate: data.endDate ?? null,
      value: data.projectValue ?? null,
      currency: data.currency,
    })
    .where(and(eq(project.id, projectId), eq(project.orgId, orgId)));
}
