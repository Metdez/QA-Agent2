import type { AutomationRowResponse } from "@/components/AutomationsJobs/types";
import { authorizeUser } from "@/lib/auth";
import { s3Client } from "@/lib/aws-clients";
import { config } from "@/lib/config";
import { getAutomationJobResponsesPrefix } from "@/modules/automations/orgAutomationS3";
import { readAutomationJobS3Object } from "@/modules/automations/readAutomationJobS3Object";
import { NotFoundError } from "@/utils/api-errors";
import { ListObjectsV2Command } from "@aws-sdk/client-s3";

export {
  getProjectAutomationJobRowResponse,
  listProjectAutomationJobRowResponses,
};

const readRowResponse = async ({
  orgId,
  jobId,
  rowIndex,
}: {
  orgId: string;
  jobId: string;
  rowIndex: string;
}): Promise<AutomationRowResponse | null> => {
  const content = await readAutomationJobS3Object({
    bucket: config.AUTOMATIONS_BUCKET,
    key: `${getAutomationJobResponsesPrefix(orgId, jobId)}${rowIndex}.json`,
  });

  if (!content) {
    return null;
  }

  return JSON.parse(content) as AutomationRowResponse;
};

const getProjectAutomationJobRowResponse = async ({
  orgId,
  jobId,
  rowIndex,
}: {
  orgId: string;
  jobId: string;
  rowIndex: string;
}): Promise<AutomationRowResponse> => {
  await authorizeUser(orgId);

  const row = await readRowResponse({ orgId, jobId, rowIndex });
  if (!row) {
    throw new NotFoundError("Row response not found");
  }

  return row;
};

const listProjectAutomationJobRowResponses = async ({
  orgId,
  jobId,
}: {
  orgId: string;
  jobId: string;
}): Promise<{ rowResponses: Record<string, AutomationRowResponse> }> => {
  await authorizeUser(orgId);

  const prefix = getAutomationJobResponsesPrefix(orgId, jobId);
  const listResponse = await s3Client.send(
    new ListObjectsV2Command({
      Bucket: config.AUTOMATIONS_BUCKET,
      Prefix: prefix,
    }),
  );

  const rowResponses: Record<string, AutomationRowResponse> = {};

  await Promise.all(
    (listResponse.Contents ?? []).map(async (item) => {
      if (!item.Key?.endsWith(".json")) {
        return;
      }

      const rowIndex = item.Key.split("/").pop()?.replace(".json", "");
      if (!rowIndex) {
        return;
      }

      const row = await readRowResponse({ orgId, jobId, rowIndex });
      if (row) {
        rowResponses[rowIndex] = row;
      }
    }),
  );

  return { rowResponses };
};
