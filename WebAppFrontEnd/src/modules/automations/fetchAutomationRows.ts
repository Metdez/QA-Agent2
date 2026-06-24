import {
  flattenTopicsToRows,
  type FlatAutomationRow,
} from "./automationTopics";
import { fetchAutomationTopics } from "./fetchAutomationTopics";

export { fetchAutomationRows };

/**
 * Fetch the automation document and flatten it to the legacy flat-row shape the
 * job manifest and the Python pipeline consume. Flattening depends on the
 * advanced flag, which the callers already hold on the `automation` row.
 */
const fetchAutomationRows = async ({
  orgId,
  automationId,
  isAdvanced,
}: {
  orgId: string;
  automationId: string;
  isAdvanced: boolean;
}): Promise<FlatAutomationRow[]> => {
  const topics = await fetchAutomationTopics({ orgId, automationId });
  return flattenTopicsToRows(topics, isAdvanced);
};
