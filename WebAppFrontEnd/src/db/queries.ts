import { NotFoundError } from "@/utils/api-errors";
import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { autodeskSession, organization, project } from "./schema";

export const getProjectById = async (orgId: string, projectId: string) =>
  await db.query.project.findFirst({
    where: and(eq(project.id, projectId), eq(project.orgId, orgId)),
  });

export const getOrganizationById = async (orgId: string) =>
  await db.query.organization.findFirst({
    where: eq(organization.id, orgId),
  });

export const getOrgNameById = async (orgId: string): Promise<string> => {
  const org = await getOrganizationById(orgId);

  if (!org) throw new NotFoundError("Organization not found");

  return org.name;
};

export const getProjectsByOrgId = async (orgId: string) =>
  await db.query.project.findMany({
    where: eq(project.orgId, orgId),
  });

export const getAutodeskSession = async (userId: string) =>
  await db.query.autodeskSession.findFirst({
    where: eq(autodeskSession.userId, userId),
  });
