"use client";

import { DownloadFormatMenu } from "@/components/shared/download-format-menu";
import { UserDisplayName } from "@/components/users/UserDisplayName";
import {
  ArrowDownTrayIcon,
  EyeIcon,
  PencilIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { JobStatusBadge } from "./JobStatusBadge";
import type { AutomationJob } from "./types";

export { AutomationOutcomeCard, JOB_DOWNLOAD_OPTIONS };
export type { JobDownloadFormat };

type JobDownloadFormat = "pdf-detailed" | "pdf-short" | "excel" | "table";

const JOB_DOWNLOAD_OPTIONS: readonly {
  value: JobDownloadFormat;
  label: string;
}[] = [
  { value: "pdf-detailed", label: "PDF Full Report (.pdf)" },
  { value: "pdf-short", label: "PDF Summaries (.pdf)" },
  { value: "excel", label: "Excel (.xlsx)" },
  { value: "table", label: "CSV (.csv)" },
];

type AutomationOutcomeCardProps = {
  job: AutomationJob;
  orgId: string;
  jobUserIds: string[];
  displayType: string;
  onView: (job: AutomationJob) => void;
  onEdit: (job: AutomationJob) => void;
  onDelete: (job: AutomationJob) => void;
  onDownload: (job: AutomationJob, format: JobDownloadFormat) => void;
};

const formatDate = (value: string) => new Date(value).toLocaleDateString();

const AutomationOutcomeCard: React.FC<AutomationOutcomeCardProps> = ({
  job,
  orgId,
  jobUserIds,
  displayType,
  onView,
  onEdit,
  onDelete,
  onDownload,
}) => {
  const t = useTranslations();
  const isCompleted = job.status === "completed";

  return (
    <div className="flex h-full flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex w-fit rounded-md bg-sky-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-sky-900/40 dark:text-sky-200">
          {displayType}
        </span>
        <JobStatusBadge status={job.status} />
      </div>

      <h3
        className="mt-3 line-clamp-2 min-h-[2lh] max-w-xs text-lg font-semibold break-words text-slate-800 dark:text-slate-100"
        title={job.title}
      >
        {job.title}
      </h3>

      <div className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
        <div>
          <span>
            {t("ranBy")}:{" "}
            <UserDisplayName
              orgId={orgId}
              userId={job.ranBy}
              userIds={jobUserIds}
            />
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <span>
            {job.selectedFiles.length} {t("files")}
          </span>
          {isCompleted && (
            <span className="text-slate-400 dark:text-slate-500">
              {t("completedAt")}: {formatDate(job.updatedAt)}
            </span>
          )}
        </div>
      </div>

      <hr className="my-4 border-slate-200 dark:border-slate-700" />

      <div className="mb-4 flex items-center justify-center gap-6 text-slate-400">
        {isCompleted && (
          <>
            <button
              onClick={() => onEdit(job)}
              className="transition-colors hover:text-blue-600"
              title={t("edit")}
            >
              <PencilIcon className="h-5 w-5" />
            </button>
            <DownloadFormatMenu
              options={JOB_DOWNLOAD_OPTIONS}
              onSelect={(format) => onDownload(job, format)}
              align="center"
            >
              <button
                className="transition-colors hover:text-blue-600"
                title={t("downloadResults")}
              >
                <ArrowDownTrayIcon className="h-5 w-5" />
              </button>
            </DownloadFormatMenu>
          </>
        )}
        <button
          onClick={() => onDelete(job)}
          className="transition-colors hover:text-red-600"
          title={t("deleteJob")}
        >
          <TrashIcon className="h-5 w-5" />
        </button>
      </div>

      {isCompleted && (
        <button
          onClick={() => onView(job)}
          className="mt-auto flex w-full items-center justify-center gap-2 rounded-md bg-sky-700 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-800"
        >
          <EyeIcon className="h-4 w-4" />
          {t("view")}
        </button>
      )}
    </div>
  );
};
