import { automation, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { eq } from "drizzle-orm";
import { getAutomationById } from "../getAutomationById";
import {
  getAutomationRowsS3Key,
  type OrgAutomationInput,
  toJsonTopics,
} from "../orgAutomationS3";

export { updateOrgAutomation };

const updateOrgAutomation = async ({
  orgId,
  automationId,
  input,
}: {
  orgId: string;
  automationId: string;
  input: OrgAutomationInput;
}) => {
  const { userId } = await authorizeUser(orgId);
  const existing = await getAutomationById({ orgId, automationId });

  await db
    .update(automation)
    .set({
      type: input.type,
      isAdvanced: input.isAdvanced,
      description: input.description,
      rbsCategory: input.rbsCategory ?? null,
      title: input.title.trim(),
      updatedBy: userId,
      updatedAt: new Date(),
    })
    .where(eq(automation.id, existing.id));

  await s3Client.send(
    new PutObjectCommand({
      Bucket: config.AUTOMATIONS_BUCKET,
      Key: getAutomationRowsS3Key(orgId, existing.id),
      Body: JSON.stringify({ topics: toJsonTopics(input.topics) }),
      ContentType: "application/json",
    }),
  );
};
