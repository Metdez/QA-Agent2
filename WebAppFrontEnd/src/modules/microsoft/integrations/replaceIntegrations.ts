import { db } from "@/db";
import { microsoftIntegration } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import type { MicrosoftIntegration } from "../types";

export type CreateIntegrationInput = {
  siteId: string;
  driveId: string;
  siteName: string;
  driveName: string;
};

export const createIntegration = async (
  projectId: string,
  input: CreateIntegrationInput,
): Promise<MicrosoftIntegration> => {
  const [created] = await db
    .insert(microsoftIntegration)
    .values({
      projectId,
      siteId: input.siteId,
      driveId: input.driveId,
      siteName: input.siteName,
      driveName: input.driveName,
    })
    .returning({
      id: microsoftIntegration.id,
      siteId: microsoftIntegration.siteId,
      driveId: microsoftIntegration.driveId,
      siteName: microsoftIntegration.siteName,
      driveName: microsoftIntegration.driveName,
    });

  return created;
};

export const deleteIntegration = async (
  projectId: string,
  integrationId: string,
): Promise<void> => {
  await db
    .delete(microsoftIntegration)
    .where(
      and(
        eq(microsoftIntegration.projectId, projectId),
        eq(microsoftIntegration.id, integrationId),
      ),
    );
};
