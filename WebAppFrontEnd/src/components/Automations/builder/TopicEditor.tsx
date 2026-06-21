"use client";

import { Textarea } from "@/components/ui/textarea";
import type {
  AutomationTopic,
  TopicEntry,
} from "@/modules/automations/automationTopics";
import { PlusIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import React from "react";

export { TopicEditor };

const fieldClassName =
  "w-full resize-none rounded-none border-0 bg-card shadow-none focus-visible:ring-0 focus-visible:ring-offset-0";

type Column = {
  field: keyof TopicEntry;
  label: string;
  placeholder: string;
  required?: boolean;
};

type TopicEditorProps = {
  topics: AutomationTopic[];
  isAdvanced: boolean;
  showErrors?: boolean;
  onAddTopic: () => void;
  onDeleteTopic: (topicIndex: number) => void;
  onUpdateTopicName: (topicIndex: number, value: string) => void;
  onAddEntry: (topicIndex: number) => void;
  onDeleteEntry: (topicIndex: number, entryIndex: number) => void;
  onUpdateEntry: (
    topicIndex: number,
    entryIndex: number,
    field: keyof TopicEntry,
    value: string,
  ) => void;
};

const TopicEditor: React.FC<TopicEditorProps> = ({
  topics,
  isAdvanced,
  showErrors = false,
  onAddTopic,
  onDeleteTopic,
  onUpdateTopicName,
  onAddEntry,
  onDeleteEntry,
  onUpdateEntry,
}) => {
  const t = useTranslations();

  const columns: Column[] = isAdvanced
    ? [
        {
          field: "searchQuery",
          label: t("searchQuery"),
          placeholder: t("searchQueryPlaceholder"),
          required: true,
        },
        {
          field: "aiAnalysisQuestion",
          label: t("aiAnalysisQuestion"),
          placeholder: t("aiAnalysisQuestionPlaceholder"),
          required: true,
        },
        {
          field: "displayQuestion",
          label: t("displayQuestion"),
          placeholder: t("displayQuestionPlaceholder"),
          required: true,
        },
        {
          field: "benchmark",
          label: t("benchmark"),
          placeholder: t("benchmarkPlaceholder"),
        },
      ]
    : [
        {
          field: "question",
          label: t("question"),
          placeholder: t("questionPlaceholder"),
          required: true,
        },
        {
          field: "benchmark",
          label: t("benchmark"),
          placeholder: t("benchmarkPlaceholder"),
        },
      ];

  return (
    <>
      <div className="space-y-4">
        {topics.map((topic, topicIndex) => (
          <div
            key={topicIndex}
            className="overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600"
          >
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2 dark:border-slate-700 dark:bg-slate-800">
              <span className="text-sm font-semibold whitespace-nowrap text-slate-700 dark:text-slate-200">
                {t("topic")}: <span className="text-red-500">*</span>
              </span>
              <input
                value={topic.topic}
                onChange={(e) => onUpdateTopicName(topicIndex, e.target.value)}
                className={`w-96 max-w-full rounded-sm bg-white px-2 py-0.5 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 dark:bg-slate-900 dark:text-slate-100${showErrors && !topic.topic.trim() ? " ring-1 ring-red-500" : ""}`}
                placeholder={t("enterTopic")}
              />
              <button
                type="button"
                onClick={() => onDeleteTopic(topicIndex)}
                title={t("deleteTopic")}
                className="ml-auto flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[3px] border border-red-300 text-red-500 transition-colors hover:bg-red-50 hover:text-red-700 dark:border-red-500/40 dark:hover:bg-red-500/10"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex border-b border-slate-200 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300">
              <div className="flex flex-1 divide-x divide-slate-200 dark:divide-slate-700">
                {columns.map((col) => (
                  <div key={col.field} className="flex-1 px-3 py-2">
                    {col.label}
                    {col.required && (
                      <span className="ml-0.5 text-red-500">*</span>
                    )}
                  </div>
                ))}
              </div>
              <div className="w-10 shrink-0" />
            </div>

            {topic.entries.map((entry, entryIndex) => (
              <div
                key={entryIndex}
                className="flex border-b border-slate-200 dark:border-slate-700"
              >
                <div className="flex flex-1 divide-x divide-slate-200 dark:divide-slate-700">
                  {columns.map((col) => {
                    const isEmpty =
                      showErrors &&
                      col.required &&
                      !(entry[col.field] ?? "").toString().trim();
                    return (
                      <div key={col.field} className="flex-1">
                        <Textarea
                          placeholder={col.placeholder}
                          value={entry[col.field] ?? ""}
                          onChange={(e) =>
                            onUpdateEntry(
                              topicIndex,
                              entryIndex,
                              col.field,
                              e.target.value,
                            )
                          }
                          className={`${fieldClassName}${isEmpty ? " border border-red-500" : ""}`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex w-10 shrink-0 items-start justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(topicIndex, entryIndex)}
                    title={t("deleteRow")}
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[3px] border border-red-300 text-red-500 transition-colors hover:bg-red-50 hover:text-red-700 dark:border-red-500/40 dark:hover:bg-red-500/10"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            <div className="p-2">
              <button
                type="button"
                onClick={() => onAddEntry(topicIndex)}
                className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-md py-2 text-sm text-slate-600 transition-colors hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <PlusIcon className="h-4 w-4" />
                {t("addEntryRow")}
              </button>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onAddTopic}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 py-3 text-sm text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <PlusIcon className="h-5 w-5" />
        {t("addNewTopic")}
      </button>
    </>
  );
};
