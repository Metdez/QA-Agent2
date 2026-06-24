import type { AutomationOrderKey } from "@/modules/automations/automationOrderKey";
import { automation, automationJob } from "@/db";
import { asc, desc, type SQL } from "drizzle-orm";

export { getAutomationJobOrderBy, getOrgAutomationOrderBy };

const getOrgAutomationOrderBy = (
  orderBy: AutomationOrderKey | null | undefined,
  hasSearchRanking: boolean,
): SQL[] => {
  if (hasSearchRanking) {
    return [];
  }

  switch (orderBy) {
    case "name":
      return [asc(automation.title)];
    case "type":
      return [asc(automation.type)];
    case "createdBy":
      return [asc(automation.createdBy)];
    case "mostRecentCreation":
      return [desc(automation.createdAt)];
    case "mostRecentRunning":
      return [desc(automation.updatedAt)];
    case "oldestCreation":
      return [asc(automation.createdAt)];
    case "oldestRunning":
      return [asc(automation.updatedAt)];
    case "version":
    case "lastRunBy":
    case null:
    case undefined:
      return [desc(automation.updatedAt)];
    default: {
      const _exhaustive: never = orderBy;
      return _exhaustive;
    }
  }
};

const getAutomationJobOrderBy = (
  orderBy: AutomationOrderKey | null | undefined,
): SQL[] => {
  switch (orderBy) {
    case "name":
      return [asc(automation.title)];
    case "type":
      return [asc(automation.type)];
    case "createdBy":
    case "lastRunBy":
      return [asc(automationJob.ranBy)];
    case "mostRecentCreation":
    case "mostRecentRunning":
      return [desc(automationJob.createdAt)];
    case "oldestCreation":
    case "oldestRunning":
      return [asc(automationJob.createdAt)];
    case "version":
    case null:
    case undefined:
      return [desc(automationJob.createdAt)];
    default: {
      const _exhaustive: never = orderBy;
      return _exhaustive;
    }
  }
};
