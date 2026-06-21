import {
  getProjectAutomationJobResults,
  listProjectAutomationJobRowResponses,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import { stripMarkdown } from "@/lib/text-formatter";
import { resolveOrgUserNames } from "@/modules/users/resolveOrgUserNames";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  AutomationJob,
  AutomationListItem,
  SourceContext,
  TopicSynthesisResponse,
} from "./types";
export { flattenSources, generateCSVs, generatePDF, generateSourceColumns };

// Update the type declaration
declare module "jspdf" {
  interface jsPDF {
    autoTable: typeof autoTable;
    lastAutoTable: {
      finalY: number;
    };
  }
}

// Add helper function to convert data to CSV
const convertToCSV = (
  data: Record<string, string>[],
  headers: string[],
): string => {
  const csvRows = [];
  // Add headers
  csvRows.push(headers.join(","));

  // Add data rows
  for (const row of data) {
    const values = headers.map((header) => {
      const value = row[header] || "";
      // Escape quotes and wrap in quotes if contains comma, quote, or newline
      const escaped = String(value).replace(/"/g, '""');
      return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
    });
    csvRows.push(values.join(","));
  }

  return csvRows.join("\n");
};

// Add helper function to generate source columns
const generateSourceColumns = (maxSources: number): string[] => {
  const columns = [];
  for (let i = 1; i <= maxSources; i++) {
    columns.push(
      `Source ${i} Document`,
      `Source ${i} Section`,
      `Source ${i} Pages`,
    );
  }
  return columns;
};

// Add helper function to flatten sources into columns
const flattenSources = (
  sources: SourceContext[],
  maxSources: number,
): Record<string, string> => {
  const result: Record<string, string> = {};
  for (let i = 0; i < maxSources; i++) {
    const source = sources[i];
    const matched_subchunk = source?.matched_subchunk;

    result[`Source ${i + 1} Document`] = source?.file_name || "";
    result[`Source ${i + 1} Section`] =
      matched_subchunk?.headings?.join(" / ") || "";
    result[`Source ${i + 1} Pages`] =
      [...new Set(matched_subchunk?.provenance?.map((p) => p.page))].join(
        ", ",
      ) || "";
  }
  return result;
};

const generateCSVs = async (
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

    // Generate individual responses CSV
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

    // Generate topic syntheses CSV
    const topicSynthesesData = [];
    const topicSourceColumns = generateSourceColumns(30);
    const topicHeaders = [
      "Topic",
      "Main Synthesis",
      "Company Synthesis",
      ...topicSourceColumns,
    ];

    // Process each topic synthesis
    for (const topicSynthesis of topicSyntheses) {
      // Add to topic syntheses data
      const topicData: Record<string, string> = {
        Topic: topicSynthesis.topic,
      };

      topicData["Main Synthesis"] = topicSynthesis.mainSynthesis || "";
      topicData["Company Synthesis"] = topicSynthesis.companySynthesis || "";

      // Add flattened sources
      Object.assign(topicData, flattenSources(topicSynthesis.usedContexts, 30));
      topicSynthesesData.push(topicData);

      // Process individual responses using the fetched data
      for (const rowIndex of topicSynthesis.rowIndices) {
        const rowResponse = rowResponses[rowIndex];

        if (rowResponse) {
          const responseData: Record<string, string> = {
            Topic: topicSynthesis.topic,
          };

          responseData["Query"] = rowResponse.query || "";
          responseData["Main Analysis"] = rowResponse.mainAnalysis || "";
          responseData["Company Position"] = rowResponse.companyPosition || "";
          responseData["Company Analysis"] = rowResponse.companyAnalysis || "";

          // Add flattened sources
          Object.assign(responseData, flattenSources(rowResponse.contexts, 12));
          individualResponsesData.push(responseData);
        } else {
          console.warn("No response found for row in topic", {
            rowIndex,
            topic: topicSynthesis.topic,
          });
        }
      }
    }

    // Convert to CSV
    const individualResponsesCSV = convertToCSV(
      individualResponsesData,
      individualHeaders,
    );
    const topicSynthesesCSV = convertToCSV(topicSynthesesData, topicHeaders);

    // Create and download files with a small delay between them
    const downloadCSV = async (
      csv: string,
      filename: string,
    ): Promise<void> => {
      return new Promise((resolve) => {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        resolve();
      });
    };

    // Download files sequentially with a small delay
    if (individualResponsesData.length > 0) {
      await downloadCSV(
        individualResponsesCSV,
        `${job.title}_individual_responses.csv`,
      );
    }

    // Add a small delay between downloads
    await new Promise((resolve) => setTimeout(resolve, 1000));

    if (topicSynthesesData.length > 0) {
      await downloadCSV(topicSynthesesCSV, `${job.title}_topic_syntheses.csv`);
    }
  } catch (error) {
    console.error("Error generating CSV", { err: error });
    alert("Failed to generate CSV files. See console for details.");
  }
};

async function getTopicSyntheses(
  orgId: string,
  projectId: string,
  selectedJobForDownload: AutomationJob,
  originalAutomation?: AutomationListItem,
) {
  const [{ topicSyntheses }, { rowResponses }] = await Promise.all([
    getProjectAutomationJobResults(
      orgId,
      projectId,
      selectedJobForDownload.automationId,
      selectedJobForDownload.id,
    ),
    listProjectAutomationJobRowResponses(
      orgId,
      projectId,
      selectedJobForDownload.automationId,
      selectedJobForDownload.id,
    ),
  ]);
  const userNames = await resolveOrgUserNames(orgId, [
    selectedJobForDownload.ranBy,
    originalAutomation?.createdBy ?? "",
  ]);
  return { topicSyntheses, rowResponses, userNames };
}

async function addPDFHeader(
  doc: jsPDF,
  selectedJobForDownload: AutomationJob,
  title: string,
  userNames: Map<string, string>,
  originalAutomation?: AutomationListItem,
): Promise<number> {
  // Add blue banner at the top - using Enlaye blue color
  doc.setFillColor(0, 77, 127); // #004D7F - Enlaye blue
  doc.rect(0, 0, 210, 20, "F"); // Smaller banner

  // Add Enlaye logo - using the existing PNG file
  try {
    // Use the existing PNG file directly
    const logoImg = new Image();
    logoImg.src = "/images/EnlayeLogoWhite.png";

    // Wait for the image to load
    await new Promise((resolve) => {
      logoImg.onload = resolve;
      logoImg.onerror = () => {
        console.error("Error loading logo image");
        resolve(null);
      };
    });

    // Create a canvas with a transparent background
    const canvas = document.createElement("canvas");
    canvas.width = logoImg.width;
    canvas.height = logoImg.height;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      // Set background to transparent
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Draw the logo
      ctx.drawImage(logoImg, 0, 0);
      // Get the data URL
      const dataUrl = canvas.toDataURL("image/png");
      // Add to PDF at the right size
      doc.addImage(dataUrl, "PNG", 10, 3, 30, 10);
    }
  } catch (logoError) {
    console.error("Error adding logo", { err: logoError });
    // Continue without the logo
  }

  // Add title using autoTable since it handles special characters better
  autoTable(doc, {
    startY: 5,
    body: [[title]],
    theme: "plain",
    styles: {
      fontSize: 14,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
      cellPadding: 0,
    },
    pageBreak: "avoid",
  });

  // Reset text color for the rest of the document
  doc.setTextColor(0, 0, 0);

  // Add metadata
  let yPos = 30; // Start lower due to smaller banner
  doc.setFontSize(14);
  doc.text("Report Metadata", 10, yPos);
  yPos += 10;

  const metadataBody = [
    ["Automation", selectedJobForDownload.title],
    ["Type", selectedJobForDownload.type],
    ["Created", new Date(selectedJobForDownload.createdAt).toLocaleString()],
    [
      "Completed",
      selectedJobForDownload.status === "completed"
        ? new Date(selectedJobForDownload.updatedAt).toLocaleString()
        : "N/A",
    ],
    ["Files Analyzed", selectedJobForDownload.selectedFiles.length.toString()],
    ["Run By", userNames.get(selectedJobForDownload.ranBy) ?? "N/A"],
  ];

  if (originalAutomation?.createdBy) {
    metadataBody.push([
      "Automation Author",
      userNames.get(originalAutomation.createdBy) ?? "N/A",
    ]);
  }

  autoTable(doc, {
    startY: yPos,
    head: [["Property", "Value"]],
    body: metadataBody,
    theme: "grid",
    headStyles: {
      fillColor: [0, 77, 127], // Enlaye blue
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: {
      fontSize: 10,
    },
  });

  // Return the Y position after the metadata table
  return doc.lastAutoTable?.finalY + 10 || yPos + 10;
}

// Renders the Topic Synthesis Summary section onto the document.
// Returns the Y position after the last topic.
function addTopicSummarySection(
  doc: jsPDF,
  topicSyntheses: TopicSynthesisResponse[],
): number {
  if (topicSyntheses.length === 0) return 0;

  // Add a new page for the topic syntheses
  doc.addPage();
  let yPos = 20;

  doc.setFontSize(16);
  doc.setTextColor(0, 77, 127); // Enlaye blue
  doc.text("Topic Synthesis Summary", 105, yPos, { align: "center" });
  doc.setTextColor(0, 0, 0);
  yPos += 15;

  // For each topic, create a section
  for (const topicSynthesis of topicSyntheses) {
    // Always start a topic on a new page to prevent mid-topic breaks
    if (yPos > 200) {
      doc.addPage();
      yPos = 20;
    }

    // Topic header
    doc.setFontSize(14);
    doc.setTextColor(0, 77, 127); // Enlaye blue
    doc.text(`Topic: ${topicSynthesis.topic}`, 10, yPos);
    doc.setTextColor(0, 0, 0);
    yPos += 10;

    if (topicSynthesis.mainSynthesis) {
      autoTable(doc, {
        startY: yPos,
        head: [["Main Analysis"]],
        body: [[stripMarkdown(topicSynthesis.mainSynthesis)]],
        theme: "plain",
        headStyles: {
          fillColor: [240, 240, 240],
          textColor: [0, 0, 0],
          fontStyle: "bold",
        },
        styles: {
          fontSize: 10,
          cellPadding: 2,
        },
        columnStyles: {
          0: { cellWidth: 170 },
        },
        pageBreak: "auto",
      });
      yPos = doc.lastAutoTable?.finalY + 10 || yPos + 10;
    }

    if (topicSynthesis.companySynthesis) {
      autoTable(doc, {
        startY: yPos,
        head: [["Company Analysis"]],
        body: [[stripMarkdown(topicSynthesis.companySynthesis)]],
        theme: "plain",
        headStyles: {
          fillColor: [240, 240, 240],
          textColor: [0, 0, 0],
          fontStyle: "bold",
        },
        styles: {
          fontSize: 10,
          cellPadding: 2,
        },
        columnStyles: {
          0: { cellWidth: 170 },
        },
        pageBreak: "auto",
      });
      yPos = doc.lastAutoTable?.finalY + 10 || yPos + 10;
    }

    // Sources table
    if (topicSynthesis.usedContexts && topicSynthesis.usedContexts.length > 0) {
      // Check if we need a new page for sources
      if (yPos > 200) {
        doc.addPage();
        yPos = 20;
      }

      const sourceRows = topicSynthesis.usedContexts.map(
        (source: SourceContext) => [
          source.file_name,
          source.matched_subchunk.headings.join(" / "),
          [
            ...new Set(source.matched_subchunk.provenance.map((p) => p.page)),
          ].join(", "),
        ],
      );

      autoTable(doc, {
        startY: yPos,
        head: [["Document", "Section", "Pages"]],
        body: sourceRows,
        theme: "grid",
        headStyles: {
          fillColor: [220, 230, 250],
          textColor: [0, 0, 0],
          fontStyle: "bold",
        },
        styles: {
          fontSize: 7,
          cellPadding: 1,
        },
        columnStyles: {
          0: { cellWidth: 90 },
          1: { cellWidth: 50 },
          2: { cellWidth: 20 },
        },
        pageBreak: "auto",
      });

      yPos = doc.lastAutoTable?.finalY + 15 || yPos + 50;
    }

    // Add a separator between topics
    if (yPos < 270) {
      // Only add separator if not near page bottom
      doc.setDrawColor(200, 200, 200);
      doc.line(10, yPos - 5, 200, yPos - 5);
      yPos += 10;
    }
  }
  return yPos;
}

type GeneratePDFProps = {
  orgId: string;
  projectId: string;
  selectedJobForDownload: AutomationJob;
  originalAutomation?: AutomationListItem;
  isShort?: boolean;
};

async function generatePDF({
  orgId,
  projectId,
  selectedJobForDownload,
  originalAutomation,
  isShort = false,
}: GeneratePDFProps) {
  try {
    const { topicSyntheses, rowResponses, userNames } = await getTopicSyntheses(
      orgId,
      projectId,
      selectedJobForDownload,
      originalAutomation,
    );

    if (!topicSyntheses || !Array.isArray(topicSyntheses)) {
      throw new Error("Invalid topic syntheses data");
    }

    // Create a new PDF document
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      putOnlyUsedFonts: true,
      floatPrecision: 16, // or "smart"
    });

    const headerTitle = isShort
      ? `${decodeURIComponent(selectedJobForDownload.projectName)} Risk Analysis Report - Key Findings`
      : `${decodeURIComponent(selectedJobForDownload.projectName)} Risk Analysis Report`;

    let yPos = await addPDFHeader(
      doc,
      selectedJobForDownload,
      headerTitle,
      userNames,
      originalAutomation,
    );

    // SECTION 1: Topic Synthesis Summary
    if (topicSyntheses.length > 0) {
      // Add a new page for the topic syntheses
      yPos = addTopicSummarySection(doc, topicSyntheses);

      // SECTION 2: Detailed Query Results (only for full PDF)
      if (!isShort) {
        // Add a new page for the detailed query results
        doc.addPage();
        yPos = 20;

        doc.setFontSize(16);
        doc.setTextColor(0, 77, 127); // Enlaye blue
        doc.text("Detailed Query Results", 105, yPos, { align: "center" });
        doc.setTextColor(0, 0, 0);
        yPos += 15;

        // Process each topic's queries
        for (const topicSynthesis of topicSyntheses) {
          // Always start a new topic on a new page
          if (yPos > 200) {
            doc.addPage();
            yPos = 20;
          }

          // Add topic header
          doc.setFontSize(14);
          doc.setTextColor(0, 77, 127); // Enlaye blue
          doc.text(`Topic: ${topicSynthesis.topic}`, 10, yPos);
          doc.setTextColor(0, 0, 0);
          yPos += 10;

          // Process each query for this topic
          for (const rowIndex of topicSynthesis.rowIndices) {
            const rowResponse = rowResponses[rowIndex];

            if (rowResponse) {
              // Always start a new response on a new page if near bottom
              if (yPos > 200) {
                doc.addPage();
                yPos = 20;
              }

              autoTable(doc, {
                startY: yPos,
                body: [
                  ["Query", rowResponse.query || ""],
                  [
                    "Main Analysis",
                    stripMarkdown(rowResponse.mainAnalysis || ""),
                  ],
                  ["Company Position", rowResponse.companyPosition || ""],
                  [
                    "Company Analysis",
                    stripMarkdown(rowResponse.companyAnalysis || ""),
                  ],
                ],
                theme: "grid",
                styles: {
                  fontSize: 8,
                  cellPadding: 3,
                  overflow: "linebreak",
                },
                columnStyles: {
                  0: { cellWidth: 35, fontStyle: "bold" },
                  1: { cellWidth: 145 },
                },
                pageBreak: "auto",
              });

              yPos = doc.lastAutoTable?.finalY + 15 || yPos + 30;

              // Add sources if available
              if (rowResponse.contexts && rowResponse.contexts.length > 0) {
                // Check if we need a new page for sources
                if (yPos > 200) {
                  doc.addPage();
                  yPos = 20;
                }

                const sourceRows = rowResponse.contexts.map((source) => [
                  source.file_name,
                  [
                    ...new Set(
                      source.matched_subchunk.provenance.map((p) => p.page),
                    ),
                  ].join(", "),
                ]);

                autoTable(doc, {
                  startY: yPos,
                  head: [["Document", "Pages"]],
                  body: sourceRows,
                  theme: "grid",
                  headStyles: {
                    fillColor: [240, 240, 240],
                    textColor: [0, 0, 0],
                    fontStyle: "bold",
                  },
                  styles: {
                    fontSize: 8,
                    cellPadding: 2,
                  },
                  columnStyles: {
                    0: { cellWidth: 150 },
                    1: { cellWidth: 40 },
                  },
                  pageBreak: "auto",
                });

                yPos = doc.lastAutoTable?.finalY + 10;
              }
            }
          }
        }

        // Add remaining files at the end if needed
        if (selectedJobForDownload.selectedFiles.length > 0) {
          // Add a new page for the files
          doc.addPage();
          let filesYPos = 20;

          doc.setFontSize(16);
          doc.setTextColor(0, 77, 127); // Enlaye blue
          doc.text("Complete List of Selected Files", 105, filesYPos, {
            align: "center",
          });
          doc.setTextColor(0, 0, 0);
          filesYPos += 15;

          // Split files into chunks to handle pagination
          const filesPerPage = 40;
          for (
            let i = 0;
            i < selectedJobForDownload.selectedFiles.length;
            i += filesPerPage
          ) {
            if (i > 0) {
              doc.addPage();
              filesYPos = 20;
            }

            // Convert each string to an array with one element
            const fileChunk = selectedJobForDownload.selectedFiles
              .slice(i, i + filesPerPage)
              .map((file) => [file]);

            autoTable(doc, {
              startY: filesYPos,
              head: [["File Path"]],
              body: fileChunk,
              theme: "grid",
              headStyles: {
                fillColor: [0, 77, 127], // Enlaye blue
                textColor: [255, 255, 255],
                fontStyle: "bold",
              },
              styles: {
                fontSize: 8,
                cellPadding: 2,
              },
            });

            filesYPos = doc.lastAutoTable?.finalY + 5;
          }
        }
      }
    }

    // Save the PDF
    const filename = isShort
      ? `${selectedJobForDownload.title}_short_report.pdf`
      : `${selectedJobForDownload.title}_report.pdf`;
    doc.save(filename);
  } catch (error) {
    console.error("Error generating PDF", { err: error });
    alert("Failed to generate PDF report. See console for details.");

    // Fallback to JSON download if PDF generation fails
    const data = JSON.stringify(selectedJobForDownload, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedJobForDownload.title}_results.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}
