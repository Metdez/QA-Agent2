import { z } from "zod/v4";

export { AUTOMATION_ORDER_KEYS, automationOrderKeySchema };
export type { AutomationOrderKey };

const AUTOMATION_ORDER_KEYS = [
  "name",
  "type",
  "version",
  "createdBy",
  "lastRunBy",
  "mostRecentCreation",
  "mostRecentRunning",
  "oldestCreation",
  "oldestRunning",
] as const;

type AutomationOrderKey = (typeof AUTOMATION_ORDER_KEYS)[number];

const automationOrderKeySchema = z.enum(AUTOMATION_ORDER_KEYS);
