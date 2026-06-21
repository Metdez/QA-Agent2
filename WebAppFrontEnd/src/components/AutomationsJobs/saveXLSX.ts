import {
  getProjectAutomationJobResults,
  listProjectAutomationJobRowResponses,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import { resolveOrgUserNames } from "@/modules/users/resolveOrgUserNames";
import ExcelJS from "exceljs";
import { flattenSources, generateSourceColumns } from "./download";
import { AutomationJob } from "./types";

export { saveXLSX };

const ENLAYE_BLUE = "004D7F";
const ENLAYE_LIGHT_BLUE = "DCE6FA";
const DARK_TEXT = "000000";
const LIGHT_TEXT = "FFFFFF";

const saveXLSX = async (
  orgId: string,
  projectId: string,
  job: AutomationJob,
) => {
  try {
    const [{ topicSyntheses }, { rowResponses }] = await Promise.all([
      getProjectAutomationJobResults(
        orgId,
        projectId,
        job.automationId,
        job.id,
      ),
      listProjectAutomationJobRowResponses(
        orgId,
        projectId,
        job.automationId,
        job.id,
      ),
    ]);

    if (!topicSyntheses || !Array.isArray(topicSyntheses)) {
      throw new Error("Invalid topic syntheses data");
    }

    const userNames = await resolveOrgUserNames(orgId, [job.ranBy]);

    // Create a new workbook with ExcelJS
    const workbook = new ExcelJS.Workbook();

    // Header styling object
    const headerStyle: Partial<ExcelJS.Style> = {
      fill: {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF" + ENLAYE_BLUE },
      },
      font: {
        bold: true,
        color: { argb: "FF" + LIGHT_TEXT },
        size: 11,
        name: "Calibri",
      },
      alignment: {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      },
      border: {
        left: { style: "medium", color: { argb: "FFFFFFFF" } },
        right: { style: "medium", color: { argb: "FFFFFFFF" } },
        top: { style: "medium", color: { argb: "FFFFFFFF" } },
        bottom: { style: "medium", color: { argb: "FFFFFFFF" } },
      },
    };

    // Alternate row styling
    const alternateRowStyle: Partial<ExcelJS.Style> = {
      fill: {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF" + ENLAYE_LIGHT_BLUE },
      },
      font: {
        size: 10,
        color: { argb: "FF" + DARK_TEXT },
        name: "Calibri",
      },
      alignment: {
        horizontal: "left",
        vertical: "top",
        wrapText: true,
      },
      border: {
        left: { style: "thin", color: { argb: "FFD3D3D3" } },
        right: { style: "thin", color: { argb: "FFD3D3D3" } },
        top: { style: "thin", color: { argb: "FFD3D3D3" } },
        bottom: { style: "thin", color: { argb: "FFD3D3D3" } },
      },
    };

    // Normal row styling
    const normalRowStyle: Partial<ExcelJS.Style> = {
      fill: {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFFFF" },
      },
      font: {
        size: 10,
        color: { argb: "FF" + DARK_TEXT },
        name: "Calibri",
      },
      alignment: {
        horizontal: "left",
        vertical: "middle",
        wrapText: true,
      },
      border: {
        left: { style: "thin", color: { argb: "FFD3D3D3" } },
        right: { style: "thin", color: { argb: "FFD3D3D3" } },
        top: { style: "thin", color: { argb: "FFD3D3D3" } },
        bottom: { style: "thin", color: { argb: "FFD3D3D3" } },
      },
    };

    // ===== SHEET 1: Topic Syntheses =====
    const topicSynthesesData = [];
    const topicSourceColumns = generateSourceColumns(30);
    const topicHeaders = [
      "Topic",
      "Main Synthesis",
      "Company Synthesis",
      ...topicSourceColumns,
    ];

    for (const topicSynthesis of topicSyntheses) {
      const topicData: Record<string, unknown> = {
        Topic: topicSynthesis.topic,
      };

      topicData["Main Synthesis"] = topicSynthesis.mainSynthesis || "";
      topicData["Company Synthesis"] = topicSynthesis.companySynthesis || "";

      Object.assign(topicData, flattenSources(topicSynthesis.usedContexts, 30));
      topicSynthesesData.push(topicData);
    }

    // Create topic syntheses sheet
    const topicWs = workbook.addWorksheet("Topic Syntheses");

    // Add headers
    const topicHeaderRow = topicWs.addRow(topicHeaders);
    topicHeaderRow.height = 25;
    topicHeaderRow.eachCell((cell) => {
      cell.style = headerStyle;
    });

    // Add data rows
    topicSynthesesData.forEach((data, index) => {
      const row = topicWs.addRow(
        topicHeaders.map((header) => data[header] || ""),
      );
      row.eachCell((cell) => {
        cell.style = index % 2 === 0 ? normalRowStyle : alternateRowStyle;
      });
    });

    // Set column widths
    topicWs.columns = topicHeaders.map((header) => ({
      header,
      key: header,
      width: Math.min(Math.max(header.length + 2, 12), 60),
    }));

    // Freeze header row
    topicWs.views = [{ state: "frozen", xSplit: 0, ySplit: 1 }];

    // ===== SHEET 2: Individual Responses =====
    const individualResponsesData = [];
    const individualSourceColumns = generateSourceColumns(12);
    const individualHeaders = [
      "Topic",
      "Query",
      "Main Analysis",
      "Company Position",
      "Company Analysis",
      ...individualSourceColumns,
    ];

    // Process each topic synthesis for individual responses
    for (const topicSynthesis of topicSyntheses) {
      for (const rowIndex of topicSynthesis.rowIndices) {
        const rowResponse = rowResponses[rowIndex];

        if (rowResponse) {
          const responseData: Record<string, unknown> = {
            Topic: topicSynthesis.topic,
          };

          responseData["Query"] = rowResponse.query || "";
          responseData["Main Analysis"] = rowResponse.mainAnalysis || "";
          responseData["Company Position"] = rowResponse.companyPosition || "";
          responseData["Company Analysis"] = rowResponse.companyAnalysis || "";

          Object.assign(responseData, flattenSources(rowResponse.contexts, 12));
          individualResponsesData.push(responseData);
        }
      }
    }

    // Create individual responses sheet
    const individualWs = workbook.addWorksheet("Individual Responses");

    // Add headers
    const individualHeaderRow = individualWs.addRow(individualHeaders);
    individualHeaderRow.height = 25;
    individualHeaderRow.eachCell((cell) => {
      cell.style = headerStyle;
    });

    // Add data rows
    individualResponsesData.forEach((data, index) => {
      const row = individualWs.addRow(
        individualHeaders.map((header) => data[header] || ""),
      );
      row.eachCell((cell) => {
        cell.style = index % 2 === 0 ? normalRowStyle : alternateRowStyle;
      });
    });

    // Set column widths
    individualWs.columns = individualHeaders.map((header) => ({
      header,
      key: header,
      width: Math.min(Math.max(header.length + 2, 12), 60),
    }));

    // Freeze header row
    individualWs.views = [{ state: "frozen", xSplit: 0, ySplit: 1 }];

    // ===== SHEET 3: Metadata =====
    const metadataWs = workbook.addWorksheet("Metadata");

    // Add title
    const titleRow = metadataWs.addRow(["Report Metadata"]);
    titleRow.height = 25;
    titleRow.getCell(1).style = {
      font: {
        bold: true,
        size: 14,
        color: { argb: "FF" + ENLAYE_BLUE },
        name: "Calibri",
      },
    };

    // Add empty row for spacing
    metadataWs.addRow([]);

    // Add header row
    const metadataHeaderRow = metadataWs.addRow(["Property", "Value"]);
    metadataHeaderRow.height = 25;
    metadataHeaderRow.eachCell((cell) => {
      cell.style = headerStyle;
    });

    // Build metadata rows
    const metadataRows = [
      ["Automation", job.title],
      ["Type", job.type],
      ["Created", new Date(job.createdAt).toLocaleString()],
      [
        "Completed",
        job.status === "completed"
          ? new Date(job.updatedAt).toLocaleString()
          : "N/A",
      ],
      ["Files Analyzed", job.selectedFiles.length.toString()],
      ["Run By", userNames.get(job.ranBy) ?? "N/A"],
    ];

    // Add metadata rows with alternating styles
    metadataRows.forEach((rowData, index) => {
      const row = metadataWs.addRow(rowData);
      row.eachCell((cell) => {
        cell.style = index % 2 === 0 ? normalRowStyle : alternateRowStyle;
      });
    });

    // Set column widths for metadata
    metadataWs.columns = [
      { header: "Property", key: "property", width: 25 },
      { header: "Value", key: "value", width: 60 },
    ];

    // Save the workbook
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${job.title}_report.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Error generating XLSX", { err: error });
    alert("Failed to generate XLSX file. See console for details.");
  }
};
