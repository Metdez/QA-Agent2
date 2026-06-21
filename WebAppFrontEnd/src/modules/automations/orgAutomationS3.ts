import type { AutomationTopic } from "./automationTopics";
import type { AutomationType, RbsCategory } from "@/db";

export const getAutomationRowsS3Key = (orgId: string, automationId: string) =>
  `${orgId}/automations/${automationId}/rows.json`;

export const getAutomationJobPrefix = (orgId: string, jobId: string) =>
  `${orgId}/jobs/${jobId}/`;

export const getAutomationJobManifestS3Key = (orgId: string, jobId: string) =>
  `${getAutomationJobPrefix(orgId, jobId)}manifest.json`;

export const getAutomationJobResultsS3Key = (orgId: string, jobId: string) =>
  `${getAutomationJobPrefix(orgId, jobId)}results.json`;

export type AutomationJobManifestDocument = {
  language: string;
  automationData: {
    rows: unknown[];
    isAdvanced: boolean;
  };
  selectedFiles: { file_id: string; file_name: string }[];
};

export const getAutomationJobResponsesPrefix = (orgId: string, jobId: string) =>
  `${getAutomationJobPrefix(orgId, jobId)}responses/`;

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type OrgAutomationInput = {
  type: AutomationType;
  topics: unknown[];
  isAdvanced: boolean;
  description: string;
  rbsCategory?: RbsCategory | null;
  title: string;
};

export type OrgAutomationListItem = {
  id: string;
  title: string;
  type: AutomationType;
  createdAt: string;
  lastModified: string;
  createdBy: string;
  rbsCategory: RbsCategory | null;
};

export type OrgAutomationDetail = OrgAutomationListItem & {
  /** Nested topics used by the builder. */
  topics: AutomationTopic[];
  /** Flattened rows kept for download/duplicate consumers. */
  rows: JsonValue[];
  isAdvanced: boolean;
  description: string;
  rbsCategory: RbsCategory | null;
  updatedBy: string;
};

export type AutomationRowsDocument = {
  rows: JsonValue[];
};

export const toJsonRows = (rows: unknown): JsonValue[] =>
  Array.isArray(rows) ? rows.filter(isJsonValue) : [];

export const toJsonTopics = (topics: unknown): JsonValue[] =>
  Array.isArray(topics) ? topics.filter(isJsonValue) : [];

const isJsonValue = (value: unknown): value is JsonValue => {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.every(isJsonValue);
  }
  if (typeof value === "object") {
    return Object.values(value).every(isJsonValue);
  }
  return false;
};

export const parseAutomationRowsDocument = (
  value: unknown,
): AutomationRowsDocument | null => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  if (
    !("rows" in value) ||
    !Array.isArray(value.rows) ||
    !value.rows.every(isJsonValue)
  ) {
    return null;
  }
  return { rows: value.rows };
};
