import { automation, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { BadRequestError } from "@/utils/api-errors";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { orgAutomationExistsByTitle } from "../orgAutomationExists";
import {
  getAutomationRowsS3Key,
  type OrgAutomationInput,
  toJsonTopics,
} from "../orgAutomationS3";

export { createOrgAutomation };

const createOrgAutomation = async ({
  orgId,
  input,
}: {
  orgId: string;
  input: OrgAutomationInput;
}): Promise<{ automationId: string }> => {
  const { userId } = await authorizeUser(orgId);

  if (await orgAutomationExistsByTitle({ orgId, title: input.title })) {
    throw new BadRequestError("An automation with this title already exists.");
  }

  const [created] = await db
    .insert(automation)
    .values({
      orgId,
      title: input.title,
      type: input.type,
      isAdvanced: input.isAdvanced,
      description: input.description,
      rbsCategory: input.rbsCategory ?? null,
      createdBy: userId,
      updatedBy: userId,
    })
    .returning({ id: automation.id });

  const key = getAutomationRowsS3Key(orgId, created.id);

  await s3Client.send(
    new PutObjectCommand({
      Bucket: config.AUTOMATIONS_BUCKET,
      Key: key,
      Body: JSON.stringify({ topics: toJsonTopics(input.topics) }),
      ContentType: "application/json",
    }),
  );

  return { automationId: created.id };
};
