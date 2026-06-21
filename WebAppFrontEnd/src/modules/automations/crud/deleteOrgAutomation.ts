import { automation, db } from "@/db";
import { authorizeUser } from "@/lib/auth";
import { s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { eq } from "drizzle-orm";
import { getAutomationById } from "../getAutomationById";
import { getAutomationRowsS3Key } from "../orgAutomationS3";

export { deleteOrgAutomation };

const deleteOrgAutomation = async ({
  orgId,
  automationId,
}: {
  orgId: string;
  automationId: string;
}) => {
  const { userId } = await authorizeUser(orgId);
  const existing = await getAutomationById({ orgId, automationId });

  await db
    .update(automation)
    .set({
      deletedAt: new Date(),
      deletedBy: userId,
      updatedAt: new Date(),
      updatedBy: userId,
    })
    .where(eq(automation.id, existing.id));

  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: config.AUTOMATIONS_BUCKET,
      Key: getAutomationRowsS3Key(orgId, existing.id),
    }),
  );
};
