"use client";

import {
  createOrgAutomation,
  updateOrgAutomation,
} from "@/app/api/orgs/[orgId]/automations/api";
import { useOrgAutomation } from "@/modules/automations/queries/useOrgAutomation";
import { Button } from "@/components/ui/button";
import { DownloadFormatMenu } from "@/components/shared/download-format-menu";
import { Input } from "@/components/ui/input";
import { RbsCategoryCombobox } from "./RbsCategoryCombobox";
import { SectionHeader } from "@/components/shared/section-header";
import { Spinner } from "@/components/shared/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { AutomationType, Organization } from "@/db";
import { useAnalytics } from "@/hooks/use-analytics";
import { useNavigationGuard } from "@/hooks/useNavigationGuard";
import { ConfirmPopup } from "@/components/confirm-popup";
import {
  AUTOMATION_DESCRIPTION_MIN_LENGTH,
  type AutomationTopic,
  anyEntryIsAdvanced,
  canPublishAutomation,
  emptyTopic,
  type TopicEntry,
} from "@/modules/automations/automationTopics";
import { useRbsCategoryOptions } from "@/modules/automations/rbsCategoryInfo";
import type { RbsCategory } from "@/db";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownTrayIcon, TableCellsIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AdvancedModeToggle } from "./builder/AdvancedModeToggle";
import { TopicEditor } from "./builder/TopicEditor";
import {
  AUTOMATION_DOWNLOAD_OPTIONS,
  type AutomationFileFormat,
  downloadEmptyAutomationTemplate,
} from "./downloadOrgAutomation";

export { BuildAutomation };

type ExcelRowData = Record<string, string | undefined>;

type BuildAutomationProps = {
  org: Organization;
  automationId?: string;
  backHref: string;
};

const BuildAutomation: React.FC<BuildAutomationProps> = ({
  org,
  automationId,
  backHref,
}) => {
  const { id: orgId, name: orgName } = org;
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { trackCoreFeatureEvent } = useAnalytics();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rbsCategories = useRbsCategoryOptions();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [rbsCategory, setRbsCategory] = useState<RbsCategory | null>(null);
  const [topics, setTopics] = useState<AutomationTopic[]>([emptyTopic()]);
  const [isAdvancedMode, setIsAdvancedMode] = useState(false);
  const { data: automationDetail, isLoading } = useOrgAutomation(
    orgId,
    automationId,
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const { showGuard, confirmNavigation, cancelNavigation } =
    useNavigationGuard(isDirty);

  const markDirty = () => setIsDirty(true);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!automationDetail) return;
    setTitle(automationDetail.title);
    setDescription(automationDetail.description);
    setRbsCategory(automationDetail.rbsCategory ?? null);
    setTopics(
      automationDetail.topics.length > 0
        ? automationDetail.topics
        : [emptyTopic()],
    );
    setIsAdvancedMode(
      automationDetail.isAdvanced ||
        anyEntryIsAdvanced(automationDetail.topics),
    );
  }, [automationDetail]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const addTopic = () => {
    setTopics((prev) => [...prev, emptyTopic()]);
    markDirty();
  };

  const deleteTopic = (topicIndex: number) => {
    setTopics((prev) => prev.filter((_, i) => i !== topicIndex));
    markDirty();
  };

  const updateTopicName = (topicIndex: number, value: string) => {
    setTopics((prev) =>
      prev.map((topic, i) =>
        i === topicIndex ? { ...topic, topic: value } : topic,
      ),
    );
    markDirty();
  };

  const addEntry = (topicIndex: number) => {
    setTopics((prev) =>
      prev.map((topic, i) =>
        i === topicIndex
          ? {
              ...topic,
              entries: [...topic.entries, { question: "", benchmark: "" }],
            }
          : topic,
      ),
    );
    markDirty();
  };

  const deleteEntry = (topicIndex: number, entryIndex: number) => {
    setTopics((prev) =>
      prev.map((topic, i) =>
        i === topicIndex
          ? {
              ...topic,
              entries: topic.entries.filter((_, j) => j !== entryIndex),
            }
          : topic,
      ),
    );
    markDirty();
  };

  const updateEntry = (
    topicIndex: number,
    entryIndex: number,
    field: keyof TopicEntry,
    value: string,
  ) => {
    setTopics((prev) =>
      prev.map((topic, i) => {
        if (i !== topicIndex) return topic;
        return {
          ...topic,
          entries: topic.entries.map((entry, j) =>
            j === entryIndex ? { ...entry, [field]: value } : entry,
          ),
        };
      }),
    );
    markDirty();
  };

  const parseSpreadsheet = async (data: Uint8Array, isCSV: boolean) => {
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(data, {
        type: "array",
        ...(isCSV ? { codepage: 65001 } : {}),
      });

      if (workbook.SheetNames.length !== 1) {
        alert("Invalid file: it must have exactly one sheet.");
        return;
      }

      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json<ExcelRowData>(worksheet, {
        defval: "",
      });

      if (jsonData.length === 0) {
        alert("The file appears to be empty");
        return;
      }

      const headerSet = new Set(
        Object.keys(jsonData[0]).map((k) => k.trim().toLowerCase()),
      );

      const requiredHeaders = isAdvancedMode
        ? [
            "topic",
            "search query",
            "ai analysis question",
            "display question",
            "company position",
          ]
        : ["risk topic", "analysis questions", "company position"];

      if (!requiredHeaders.every((h) => headerSet.has(h))) {
        alert(
          isAdvancedMode
            ? "File must contain the following headers: Topic, Search Query, AI Analysis Question, Display Question, Company Position"
            : "File must contain the following headers: Risk Topic, Analysis Questions, Company Position",
        );
        return;
      }

      const get = (row: ExcelRowData, key: string) =>
        row[key] || row[key.toLowerCase()] || "";

      const grouped = new Map<string, AutomationTopic>();
      for (const row of jsonData) {
        const topicName = isAdvancedMode
          ? get(row, "Topic")
          : get(row, "Risk Topic");
        let topic = grouped.get(topicName);
        if (!topic) {
          topic = { topic: topicName, entries: [] };
          grouped.set(topicName, topic);
        }

        topic.entries.push(
          isAdvancedMode
            ? {
                question: get(row, "Display Question"),
                benchmark: get(row, "Company Position"),
                searchQuery: get(row, "Search Query"),
                aiAnalysisQuestion: get(row, "AI Analysis Question"),
                displayQuestion: get(row, "Display Question"),
              }
            : {
                question: get(row, "Analysis Questions"),
                benchmark: get(row, "Company Position"),
              },
        );
      }

      const parsedTopics = [...grouped.values()];
      setTopics(parsedTopics.length > 0 ? parsedTopics : [emptyTopic()]);
      markDirty();
    } catch (error) {
      console.error("Error parsing file:", error);
      alert(
        "Failed to parse file. Please make sure it is a valid CSV or XLSX file.",
      );
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "csv" && extension !== "xlsx") {
      alert("Please upload a CSV or XLSX file");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const data = new Uint8Array(e.target?.result as ArrayBuffer);
      void parseSpreadsheet(data, extension === "csv");
    };
    reader.readAsArrayBuffer(file);
    event.target.value = "";
  };

  const handleDownloadTemplate = (format: AutomationFileFormat) => {
    void downloadEmptyAutomationTemplate({
      title: title.trim(),
      isAdvanced: isAdvancedMode,
      format,
    });
  };

  const canPublish = canPublishAutomation({
    title,
    description,
    topics,
    isAdvanced: isAdvancedMode,
  });

  const handleSave = async () => {
    setSubmitted(true);
    const trimmedTitle = title.trim();
    if (!canPublish) return;

    setIsSaving(true);
    try {
      if (automationId) {
        await updateOrgAutomation(orgId, automationId, {
          type: "Project Risk Automation",
          topics,
          isAdvanced: isAdvancedMode,
          description,
          rbsCategory,
          title: trimmedTitle,
        });
        trackCoreFeatureEvent("automation_saved", {
          org: orgName,
          automation_type: "Project Risk Automation",
          automation_title: trimmedTitle,
          feature_area: "automation_builder",
        });
      } else {
        await createOrgAutomation(orgId, {
          title: trimmedTitle,
          type: "Project Risk Automation",
          topics,
          isAdvanced: isAdvancedMode,
          description,
          rbsCategory,
        });
        trackCoreFeatureEvent("automation_created", {
          org: orgName,
          automation_type: "Project Risk Automation",
          automation_title: trimmedTitle,
          feature_area: "automation_builder",
        });
      }

      void queryClient.invalidateQueries({
        queryKey: ["orgAutomations", orgId],
      });
      flushSync(() => setIsDirty(false));
      router.push(backHref);
    } catch (error) {
      console.error("Error saving automation:", error);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center p-6">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="min-h-0 w-full flex-1 overflow-y-auto p-6">
      <SectionHeader
        className="mb-6"
        title={automationId ? t("edit") : t("buildNewAutomation")}
        subtitle={t("buildAutomationSubtitle")}
      />

      <div className="space-y-4">
        <input
          type="file"
          ref={fileInputRef}
          accept=".csv,.xlsx"
          onChange={handleFileUpload}
          className="hidden"
        />

        <div className="grid grid-cols-[1fr_1fr_auto_auto] items-end gap-3">
          <div className="space-y-1">
            <label className="text-sm font-medium">
              {t("automationName")} <span className="text-red-500">*</span>
            </label>
            <Input
              placeholder={t("automationName")}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                markDirty();
              }}
              className={`h-10 w-full min-w-0 bg-card${submitted && !title.trim() ? " border-red-500 focus-visible:ring-red-500" : ""}`}
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">{t("rbsCategory")}</label>
            <RbsCategoryCombobox
              options={[
                { value: "none", label: t("noCategory") },
                ...rbsCategories.map((cat) => ({
                  value: cat.key,
                  label: cat.name,
                })),
              ]}
              value={rbsCategory ?? "none"}
              onChange={(v) => {
                setRbsCategory(v === "none" ? null : (v as RbsCategory));
                markDirty();
              }}
              placeholder={t("chooseRbsCategory")}
              triggerClassName="h-10 w-full bg-card"
            />
          </div>

          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bg-primary hover:bg-primary-hover whitespace-nowrap"
          >
            <TableCellsIcon className="h-4 w-4" />
            {t("uploadTemplate")}
          </Button>

          <DownloadFormatMenu
            options={AUTOMATION_DOWNLOAD_OPTIONS}
            onSelect={handleDownloadTemplate}
            contentClassName="w-[var(--radix-dropdown-menu-trigger-width)] min-w-0"
          >
            <Button
              type="button"
              variant="outline"
              className="whitespace-nowrap"
            >
              <ArrowDownTrayIcon className="h-4 w-4" />
              {t("downloadEmptyTemplate")}
            </Button>
          </DownloadFormatMenu>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-[1fr_20rem]">
          <div className="flex flex-col space-y-1">
            <label className="text-sm font-medium">
              {t("automationDescription")}{" "}
              <span className="text-red-500">*</span>
              <span className="ml-1 text-xs font-normal text-red-500">
                {t("descriptionMinLength", {
                  count: AUTOMATION_DESCRIPTION_MIN_LENGTH,
                })}
              </span>
            </label>
            <div className="relative flex-1">
              <Textarea
                placeholder={t("automationDescription")}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  markDirty();
                }}
                className={`h-full min-h-[64px] bg-card pb-6${submitted && description.trim().length < AUTOMATION_DESCRIPTION_MIN_LENGTH ? " border-red-500 focus-visible:ring-red-500" : ""}`}
              />
              <span className="pointer-events-none absolute bottom-2 right-3 text-xs text-slate-400">
                {t("descriptionCharCount", {
                  count: description.trim().length,
                })}
              </span>
            </div>
          </div>

          <div className="flex flex-col space-y-1">
            <span aria-hidden className="invisible text-sm font-medium">
              {t("automationDescription")}
            </span>
            <AdvancedModeToggle
              className="flex-1"
              enabled={isAdvancedMode}
              onChange={(v) => {
                setIsAdvancedMode(v);
                setTopics((prev) =>
                  prev.map((topic) => ({
                    ...topic,
                    entries: topic.entries.map((entry) =>
                      v
                        ? {
                            ...entry,
                            aiAnalysisQuestion:
                              entry.aiAnalysisQuestion ?? entry.question,
                            displayQuestion:
                              entry.displayQuestion ?? entry.question,
                          }
                        : {
                            ...entry,
                            question:
                              entry.question ||
                              entry.displayQuestion ||
                              entry.aiAnalysisQuestion ||
                              "",
                          },
                    ),
                  })),
                );
                markDirty();
              }}
            />
          </div>
        </div>

        <TopicEditor
          topics={topics}
          isAdvanced={isAdvancedMode}
          showErrors={submitted}
          onAddTopic={addTopic}
          onDeleteTopic={deleteTopic}
          onUpdateTopicName={updateTopicName}
          onAddEntry={addEntry}
          onDeleteEntry={deleteEntry}
          onUpdateEntry={updateEntry}
        />

        <div className="flex items-center justify-end">
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="bg-slate-800 hover:bg-slate-900"
          >
            {t("publishToLibrary")}
          </Button>
        </div>
      </div>

      <ConfirmPopup
        open={showGuard}
        onOpenChange={(open) => {
          if (!open) cancelNavigation();
        }}
        title={t("exitingPage")}
        description={t("exitingPageDescription")}
        note={t("exitingPageNote")}
        cancelLabel={t("cancelChanges")}
        confirmLabel={t("keepEditing")}
        confirmVariant="default"
        onCancel={confirmNavigation}
        onConfirm={cancelNavigation}
      />
    </div>
  );
};
