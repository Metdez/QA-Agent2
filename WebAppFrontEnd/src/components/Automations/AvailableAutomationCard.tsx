"use client";

import { AutomationTypeBadge } from "@/components/Automations/AutomationTypeBadge";
import { DownloadFormatMenu } from "@/components/shared/download-format-menu";
import { UserDisplayName } from "@/components/users/UserDisplayName";
import { AUTOMATION_DOWNLOAD_OPTIONS } from "@/components/Automations/downloadOrgAutomation";
import type { OrgAutomationListItem } from "@/modules/automations/orgAutomationS3";
import {
  ArrowDownTrayIcon,
  DocumentDuplicateIcon,
  PencilIcon,
  PlayIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";

export { AvailableAutomationCard };

type AvailableAutomationCardProps = {
  automation: OrgAutomationListItem;
  orgId: string;
  authorUserIds: string[];
  displayType: string;
  isSelected?: boolean;
  onRun?: (automation: OrgAutomationListItem) => void;
  onEdit: (automation: OrgAutomationListItem) => void;
  onDuplicate: (automation: OrgAutomationListItem) => void;
  onDelete: (automation: OrgAutomationListItem) => void;
  onDownload: (
    automation: OrgAutomationListItem,
    format: "xlsx" | "csv" | "ods",
  ) => void;
};

const formatDate = (value: string) => new Date(value).toLocaleDateString();

const AvailableAutomationCard: React.FC<AvailableAutomationCardProps> = ({
  automation,
  orgId,
  authorUserIds,
  displayType,
  isSelected = false,
  onRun,
  onEdit,
  onDuplicate,
  onDelete,
  onDownload,
}) => {
  const t = useTranslations();

  return (
    <div
      className={`flex h-full flex-col rounded-lg border bg-white p-5 shadow-sm dark:bg-slate-800 ${
        isSelected
          ? "border-blue-500 ring-2 ring-blue-500"
          : "border-slate-200 dark:border-slate-700"
      }`}
    >
      <AutomationTypeBadge>{displayType}</AutomationTypeBadge>

      <h3
        className="mt-3 line-clamp-2 min-h-[2lh] max-w-xs text-lg font-semibold break-words text-slate-800 dark:text-slate-100"
        title={automation.title}
      >
        {automation.title}
      </h3>

      <div className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
        <div>
          <span>
            {t("author")}:{" "}
            <UserDisplayName
              orgId={orgId}
              userId={automation.createdBy}
              userIds={authorUserIds}
            />
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <span className="text-slate-400 dark:text-slate-500">
            {t("createdAtHeader")}: {formatDate(automation.createdAt)}
          </span>
          <span className="text-slate-400 dark:text-slate-500">
            {t("lastModifiedHeader")}: {formatDate(automation.lastModified)}
          </span>
        </div>
      </div>

      <hr className="my-4 border-slate-200 dark:border-slate-700" />

      <div className="mb-4 flex items-center justify-center gap-6 text-slate-400">
        <button
          onClick={() => onEdit(automation)}
          className="cursor-pointer transition-colors hover:text-blue-600"
          title={t("edit")}
        >
          <PencilIcon className="h-5 w-5" />
        </button>
        <button
          onClick={() => onDuplicate(automation)}
          className="cursor-pointer transition-colors hover:text-blue-600"
          title={t("duplicateAutomation")}
        >
          <DocumentDuplicateIcon className="h-5 w-5" />
        </button>
        <DownloadFormatMenu
          options={AUTOMATION_DOWNLOAD_OPTIONS}
          onSelect={(format) => onDownload(automation, format)}
          align="center"
        >
          <button
            className="cursor-pointer transition-colors hover:text-blue-600"
            title={t("downloadResults")}
          >
            <ArrowDownTrayIcon className="h-5 w-5" />
          </button>
        </DownloadFormatMenu>
        <button
          onClick={() => onDelete(automation)}
          className="cursor-pointer transition-colors hover:text-red-600"
          title={t("deleteAutomation")}
        >
          <TrashIcon className="h-5 w-5" />
        </button>
      </div>

      {onRun && (
        <button
          onClick={() => onRun(automation)}
          className="mt-auto flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-sky-700 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-800"
        >
          <PlayIcon className="h-4 w-4" />
          {t("run")}
        </button>
      )}
    </div>
  );
};
