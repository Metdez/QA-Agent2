import { authorizeUser } from "@/lib/auth";
import { flattenTopicsToRows } from "../automationTopics";
import { fetchAutomationTopics } from "../fetchAutomationTopics";
import { getAutomationById } from "../getAutomationById";
import type { OrgAutomationDetail } from "../orgAutomationS3";

export { getOrgAutomation };

const getOrgAutomation = async ({
  orgId,
  automationId,
}: {
  orgId: string;
  automationId: string;
}): Promise<OrgAutomationDetail> => {
  await authorizeUser(orgId);

  const row = await getAutomationById({ orgId, automationId });
  const topics = await fetchAutomationTopics({
    orgId,
    automationId: row.id,
  });

  return {
    id: row.id,
    title: row.title,
    type: row.type,
    createdAt: row.createdAt.toISOString(),
    lastModified: row.updatedAt.toISOString(),
    createdBy: row.createdBy,
    topics,
    rows: flattenTopicsToRows(topics, row.isAdvanced),
    isAdvanced: row.isAdvanced,
    description: row.description,
    rbsCategory: row.rbsCategory,
    updatedBy: row.updatedBy,
  };
};
