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

export type AutomationsTableProps = {
  automations: OrgAutomationListItem[];
  orgId: string;
  authorUserIds: string[];
  displayMap: Record<string, string>;
  keyMap: Record<string, string>;
  showAuthor: boolean;
  selectedAutomationId?: string | null;
  onSelect?: (automation: OrgAutomationListItem) => void;
  onEdit: (automation: OrgAutomationListItem) => void;
  onDuplicate: (automation: OrgAutomationListItem) => void;
  onDelete: (automation: OrgAutomationListItem) => void;
  onDownload: (
    automation: OrgAutomationListItem,
    format: "xlsx" | "csv" | "ods",
  ) => void;
};

export const AutomationsTable: React.FC<AutomationsTableProps> = ({
  automations,
  orgId,
  authorUserIds,
  displayMap,
  keyMap,
  showAuthor,
  selectedAutomationId,
  onSelect,
  onEdit,
  onDuplicate,
  onDelete,
  onDownload,
}) => {
  const t = useTranslations();

  return (
    <div className="rounded-lg bg-white shadow-sm dark:bg-slate-800">
      <Table className="[&_td]:py-2 [&_th]:h-10">
        <TableHeader>
          <TableRow>
            <TableHead>{t("automationTitle")}</TableHead>
            <TableHead>{t("automationType")}</TableHead>
            {showAuthor && <TableHead>{t("author")}</TableHead>}
            <TableHead>{t("createdAtHeader")}</TableHead>
            <TableHead>{t("lastModifiedHeader")}</TableHead>
            <TableHead>{t("actions")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {automations.map((automation) => {
            const typeKey = keyMap[automation.type] || automation.type;
            const displayType = displayMap[typeKey] || automation.type;

            return (
              <TableRow
                key={automation.id}
                className={
                  selectedAutomationId === automation.id
                    ? "bg-blue-50 dark:bg-blue-900/20"
                    : ""
                }
              >
                <TableCell className="max-w-xs truncate font-medium">
                  {automation.title}
                </TableCell>
                <TableCell>
                  <AutomationTypeBadge>{displayType}</AutomationTypeBadge>
                </TableCell>
                {showAuthor && (
                  <TableCell>
                    <UserDisplayName
                      orgId={orgId}
                      userId={automation.createdBy}
                      userIds={authorUserIds}
                    />
                  </TableCell>
                )}
                <TableCell>
                  {new Date(automation.createdAt).toLocaleString()}
                </TableCell>
                <TableCell>
                  {new Date(automation.lastModified).toLocaleString()}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {onSelect && (
                      <button
                        onClick={() => onSelect(automation)}
                        className="cursor-pointer p-1 text-slate-400 transition-colors hover:text-blue-600"
                        title={t("startAutomation")}
                      >
                        <PlayIcon className="h-5 w-5" />
                      </button>
                    )}
                    <button
                      onClick={() => onEdit(automation)}
                      className="cursor-pointer p-1 text-slate-400 transition-colors hover:text-blue-600"
                      title={t("edit")}
                    >
                      <PencilIcon className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => onDuplicate(automation)}
                      className="cursor-pointer p-1 text-slate-400 transition-colors hover:text-blue-600"
                      title={t("duplicateAutomation")}
                    >
                      <DocumentDuplicateIcon className="h-5 w-5" />
                    </button>
                    <DownloadFormatMenu
                      options={AUTOMATION_DOWNLOAD_OPTIONS}
                      onSelect={(format) => onDownload(automation, format)}
                    >
                      <button
                        className="cursor-pointer p-1 text-slate-400 transition-colors hover:text-blue-600"
                        title={t("downloadResults")}
                      >
                        <ArrowDownTrayIcon className="h-5 w-5" />
                      </button>
                    </DownloadFormatMenu>
                    <button
                      onClick={() => onDelete(automation)}
                      className="cursor-pointer p-1 text-slate-400 transition-colors hover:text-red-600"
                      title={t("deleteAutomation")}
                    >
                      <TrashIcon className="h-5 w-5" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};
