"use client";

import { AutomationTypeBadge } from "@/components/Automations/AutomationTypeBadge";
import { DownloadFormatMenu } from "@/components/shared/download-format-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UserDisplayName } from "@/components/users/UserDisplayName";
import {
  ArrowDownTrayIcon,
  EyeIcon,
  PencilIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import React from "react";
import { JOB_DOWNLOAD_OPTIONS } from "./AutomationOutcomeCard";
import type { OutcomeJobsViewProps } from "./OutcomeJobsGrid";

export { OutcomeJobsTable };

const statusClasses = (status: string) => {
  if (status === "queued") return "bg-gray-100 text-gray-800";
  if (status === "processing") return "bg-yellow-100 text-yellow-800";
  if (status === "completed") return "bg-green-100 text-green-800";
  return "bg-red-100 text-red-800";
};

const OutcomeJobsTable: React.FC<OutcomeJobsViewProps> = ({
  jobs,
  organization,
  jobUserIds,
  getDisplayType,
  onToggle,
  onEdit,
  onDownload,
  onDelete,
}) => {
  const t = useTranslations();

  return (
    <div className="overflow-x-auto rounded-lg bg-white shadow-sm dark:bg-slate-800">
      <Table className="[&_td]:py-2 [&_th]:h-10">
        <TableHeader>
          <TableRow>
            <TableHead>{t("automationTitle")}</TableHead>
            <TableHead>{t("automationType")}</TableHead>
            <TableHead>{t("N_files")}</TableHead>
            <TableHead>{t("status")}</TableHead>
            <TableHead>{t("ranBy")}</TableHead>
            <TableHead>{t("completedAt")}</TableHead>
            <TableHead>{t("actions")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => (
            <TableRow key={job.id}>
              <TableCell className="max-w-xs truncate font-medium">
                {job.title}
              </TableCell>
              <TableCell>
                <AutomationTypeBadge>
                  {getDisplayType(job.type)}
                </AutomationTypeBadge>
              </TableCell>
              <TableCell>{job.selectedFiles.length} files</TableCell>
              <TableCell>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClasses(
                    job.status,
                  )}`}
                >
                  {job.status === "processing" ? (
                    <div className="flex items-center space-x-1">
                      <div className="h-3 w-3 animate-spin rounded-full border-b-2 border-yellow-800" />
                      <span>Processing</span>
                    </div>
                  ) : (
                    (job.status || "Unknown").charAt(0).toUpperCase() +
                    (job.status || "Unknown").slice(1)
                  )}
                </span>
              </TableCell>
              <TableCell>
                <UserDisplayName
                  orgId={organization.id}
                  userId={job.ranBy}
                  userIds={jobUserIds}
                />
              </TableCell>
              <TableCell>
                {job.status === "completed"
                  ? new Date(job.updatedAt).toLocaleString()
                  : "-"}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {job.status === "completed" && (
                    <>
                      <button
                        onClick={() => onToggle(job.id)}
                        className="p-1 text-slate-400 transition-colors hover:text-blue-600"
                        title={t("view")}
                      >
                        <EyeIcon className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => onEdit(job.automationId)}
                        className="p-1 text-slate-400 transition-colors hover:text-blue-600"
                        title={t("edit")}
                      >
                        <PencilIcon className="h-5 w-5" />
                      </button>
                      <DownloadFormatMenu
                        options={JOB_DOWNLOAD_OPTIONS}
                        onSelect={(format) => onDownload(job, format)}
                      >
                        <button
                          className="p-1 text-slate-400 transition-colors hover:text-blue-600"
                          title={t("downloadResults")}
                        >
                          <ArrowDownTrayIcon className="h-5 w-5" />
                        </button>
                      </DownloadFormatMenu>
                    </>
                  )}
                  <button
                    onClick={() => onDelete(job)}
                    className="p-1 text-slate-400 transition-colors hover:text-red-600"
                    title={t("deleteJob")}
                  >
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
