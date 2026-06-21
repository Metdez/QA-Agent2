"use client";

import { getOrgAutomation } from "@/app/api/orgs/[orgId]/automations/api";
import type { OrgAutomationListItem } from "@/modules/automations/orgAutomationS3";

type RiskRow = {
  riskTopic: string;
  analysisQuestions?: string;
  companyPosition: string;
  searchQuery?: string;
  aiAnalysisQuestion?: string;
  displayQuestion?: string;
};

export type AutomationFileFormat = "xlsx" | "csv" | "ods";

export const AUTOMATION_DOWNLOAD_OPTIONS: readonly {
  value: AutomationFileFormat;
  label: string;
}[] = [
  { value: "xlsx", label: "Excel (.xlsx)" },
  { value: "csv", label: "CSV (.csv)" },
  { value: "ods", label: "OpenDocument (.ods)" },
];

const isAdvancedModeRow = (row: RiskRow): boolean =>
  Boolean(
    row.searchQuery !== undefined ||
      row.aiAnalysisQuestion !== undefined ||
      row.displayQuestion !== undefined,
  );

/** Column headers for the automation template/export, by mode. */
export const getAutomationTemplateHeaders = (isAdvanced: boolean): string[] =>
  isAdvanced
    ? [
        "Topic",
        "Search Query",
        "AI Analysis Question",
        "Display Question",
        "Company Position",
      ]
    : ["Risk Topic", "Analysis Questions", "Company Position"];

const rowToCells = (row: RiskRow, isAdvanced: boolean): string[] =>
  isAdvanced
    ? [
        row.riskTopic,
        row.searchQuery || "",
        row.aiAnalysisQuestion || "",
        row.displayQuestion || "",
        row.companyPosition,
      ]
    : [row.riskTopic, row.analysisQuestions || "", row.companyPosition];

const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;

const buildCsv = (headers: string[], rows: RiskRow[], isAdvanced: boolean) => {
  const csvContent = [
    "sep=,",
    headers.join(","),
    ...rows.map((row) => rowToCells(row, isAdvanced).map(escapeCsv).join(",")),
  ].join("\n");

  // Prefix a UTF-8 BOM so Excel detects the encoding.
  return "﻿" + csvContent;
};

const triggerDownload = (blob: Blob, fileName: string) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const downloadSpreadsheet = async ({
  fileNameBase,
  headers,
  rows,
  isAdvanced,
  format,
}: {
  fileNameBase: string;
  headers: string[];
  rows: RiskRow[];
  isAdvanced: boolean;
  format: AutomationFileFormat;
}) => {
  if (format === "csv") {
    const blob = new Blob([buildCsv(headers, rows, isAdvanced)], {
      type: "text/csv;charset=utf-8;",
    });
    triggerDownload(blob, `${fileNameBase}.csv`);
    return;
  }

  const XLSX = await import("xlsx");
  const data = [headers, ...rows.map((row) => rowToCells(row, isAdvanced))];
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet(data);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Automation Data");
  XLSX.writeFile(workbook, `${fileNameBase}.${format}`, { bookType: format });
};

export const downloadOrgAutomationFile = async ({
  orgId,
  automation,
  format,
}: {
  orgId: string;
  automation: OrgAutomationListItem;
  format: AutomationFileFormat;
}) => {
  const fullAutomation = await getOrgAutomation(orgId, automation.id);
  const rows = fullAutomation.rows as unknown as RiskRow[];
  const isAdvanced =
    fullAutomation.isAdvanced ||
    (rows.length > 0 && isAdvancedModeRow(rows[0]));

  await downloadSpreadsheet({
    fileNameBase: `Enlaye - ${fullAutomation.title}_risk_analysis`,
    headers: getAutomationTemplateHeaders(isAdvanced),
    rows,
    isAdvanced,
    format,
  });
};

/** Download a headers-only template for the current mode (no saved automation). */
export const downloadEmptyAutomationTemplate = async ({
  title,
  isAdvanced,
  format,
}: {
  title: string;
  isAdvanced: boolean;
  format: AutomationFileFormat;
}) => {
  await downloadSpreadsheet({
    fileNameBase: `Enlaye - ${title || "automation"}_template`,
    headers: getAutomationTemplateHeaders(isAdvanced),
    rows: [],
    isAdvanced,
    format,
  });
};
