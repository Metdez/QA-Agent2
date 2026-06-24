import type { AutomationOrderKey } from "@/modules/automations/automationOrderKey";

export { AUTOMATION_ORDER_OPTIONS };
export type { AutomationOrderKey, AutomationOrderOption };

type AutomationOrderOption = {
  key: AutomationOrderKey;
  labelKey: string;
};

const AUTOMATION_ORDER_OPTIONS: AutomationOrderOption[] = [
  { key: "name", labelKey: "filterName" },
  { key: "type", labelKey: "filterType" },
  { key: "version", labelKey: "filterVersion" },
  { key: "createdBy", labelKey: "filterCreatedBy" },
  { key: "lastRunBy", labelKey: "filterLastRunBy" },
  { key: "mostRecentCreation", labelKey: "filterMostRecentCreation" },
  { key: "mostRecentRunning", labelKey: "filterMostRecentRunning" },
  { key: "oldestCreation", labelKey: "filterOldestCreation" },
  { key: "oldestRunning", labelKey: "filterOldestRunning" },
];
