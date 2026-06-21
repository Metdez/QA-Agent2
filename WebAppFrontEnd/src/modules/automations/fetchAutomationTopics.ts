import { s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { NotFoundError } from "@/utils/api-errors";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { type AutomationTopic, normalizeToTopics } from "./automationTopics";
import { getAutomationRowsS3Key } from "./orgAutomationS3";

export { fetchAutomationTopics };

/** Read the `{ topics }` document from S3 and return the parsed topic list. */
const fetchAutomationTopics = async ({
  orgId,
  automationId,
}: {
  orgId: string;
  automationId: string;
}): Promise<AutomationTopic[]> => {
  const key = getAutomationRowsS3Key(orgId, automationId);

  try {
    const response = await s3Client.send(
      new GetObjectCommand({
        Bucket: config.AUTOMATIONS_BUCKET,
        Key: key,
      }),
    );
    const body = await response.Body?.transformToString();
    if (!body) throw new NotFoundError("Automation not found.");

    return normalizeToTopics(JSON.parse(body)).topics;
  } catch (error) {
    if (error instanceof Error && error.name === "NoSuchKey") {
      throw new NotFoundError("Automation not found.");
    }

    throw error;
  }
};
