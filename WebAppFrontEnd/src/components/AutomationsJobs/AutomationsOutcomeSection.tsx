"use client";

import { getOrgAutomation } from "@/app/api/orgs/[orgId]/automations/api";
import { deleteProjectAutomationJob } from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import type { AutomationOrderKey } from "@/components/Automations/automationOrdering";
import { AutomationsToolbar } from "@/components/Automations/AutomationsToolbar";
import { usePersistentViewMode } from "@/components/Automations/usePersistentViewMode";
import type { ViewMode } from "@/components/Automations/viewMode";
import { ConfirmPopup } from "@/components/confirm-popup";
import { CheckSquareIcon } from "@/components/icons/CheckSquareIcon";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Pagination,
  pinnedPaginationSectionClass,
} from "@/components/shared/pagination";
import { SectionHeader } from "@/components/shared/section-header";
import { Spinner } from "@/components/shared/spinner";
import { RbsCategoryCombobox } from "@/components/Automations/RbsCategoryCombobox";
import type { AutomationType, Organization, Project } from "@/db";
import { useAnalytics } from "@/hooks/use-analytics";
import { buildProjectUrl } from "@/lib/navigation";
import { useAutomationTypeInfo } from "@/modules/automations/automationTypeInfo";
import { useAllProjectAutomationJobs } from "@/modules/automationsJobs/queries/useAllProjectAutomationJobs";
import { projectAutomationJobsQueryKey } from "@/modules/automationsJobs/queries/useProjectAutomationJobs";
import { useRbsCategoryOptions } from "@/modules/automations/rbsCategoryInfo";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import { generateCSVs, generatePDF } from "./download";
import { OutcomeJobsGrid, type OutcomeJobsViewProps } from "./OutcomeJobsGrid";
import { OutcomeJobsTable } from "./OutcomeJobsTable";
import { saveXLSX } from "./saveXLSX";
import type { AutomationJob } from "./types";

export { AutomationsOutcomeSection };

type OutcomeDownloadFormat = "pdf-detailed" | "pdf-short" | "excel" | "table";

function getAutomationDisplayType(
  type: AutomationType,
  displayMap: Record<string, string>,
  keyMap: Record<string, string>,
) {
  const typeKey = keyMap[type] || type;
  return displayMap[typeKey] || type;
}

type AutomationsOutcomeSectionProps = {
  project: Project;
  organization: Organization;
  showViewAll?: boolean;
  showSearch?: boolean;
  aboveContent?: React.ReactNode;
  defaultViewMode?: ViewMode;
  viewModeCookieName: string;
  recent?: boolean;
};

const RECENT_LIMIT = 3;

const AutomationsOutcomeSection: React.FC<AutomationsOutcomeSectionProps> = ({
  project,
  organization,
  showViewAll = false,
  showSearch = false,
  aboveContent,
  defaultViewMode = "list",
  viewModeCookieName,
  recent = false,
}) => {
  const t = useTranslations();
  const tSidebar = useTranslations("sidebar");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { trackCoreFeatureEvent } = useAnalytics();
  const { displayMap, keyMap } = useAutomationTypeInfo("automationTypes");

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchTerm.trim(), 300);
  const [rbsCategoryFilter, setRbsCategoryFilter] = useState<string>("all");
  const [activeOrder, setActiveOrder] = useState<AutomationOrderKey | null>(
    null,
  );
  const {
    jobs: automationJobs,
    total,
    isLoadingJobs,
    page,
    setPage,
    pageSize,
    setPageSize,
  } = useAllProjectAutomationJobs(organization.id, project.id, {
    // Recent view fetches only the 3 most recent outputs (default order is
    // createdAt desc).
    limit: recent ? RECENT_LIMIT : undefined,
    filters: {
      search: debouncedSearchTerm || undefined,
      rbsCategory: rbsCategoryFilter !== "all" ? rbsCategoryFilter : undefined,
      orderBy: activeOrder ?? undefined,
    },
  });
  const rbsCategories = useRbsCategoryOptions();

  const [viewMode, setViewMode] = usePersistentViewMode(
    viewModeCookieName,
    defaultViewMode,
  );

  const jobUserIds = useMemo(
    () => automationJobs.map((job) => job.ranBy),
    [automationJobs],
  );

  const [jobToDelete, setJobToDelete] = useState<AutomationJob | null>(null);
  const [isDeletePending, setIsDeletePending] = useState(false);

  const buildEditHref = (automationId: string) =>
    buildProjectUrl({
      orgId: organization.id,
      projectId: project.id,
      path: `/automations/builder/${encodeURIComponent(automationId)}`,
    });

  const navigateToJobDetail = (jobId: string) => {
    router.push(
      buildProjectUrl({
        orgId: organization.id,
        projectId: project.id,
        path: `/automations/jobs/${jobId}`,
      }),
    );
  };

  const downloadJobAs = async (
    job: AutomationJob,
    format: OutcomeDownloadFormat,
  ) => {
    try {
      if (format === "pdf-detailed" || format === "pdf-short") {
        const originalAutomation = await getOrgAutomation(
          organization.id,
          job.automationId,
        );
        await generatePDF({
          orgId: organization.id,
          projectId: project.id,
          selectedJobForDownload: job,
          originalAutomation,
          isShort: format === "pdf-short",
        });
      } else if (format === "table") {
        await generateCSVs(organization.id, project.id, job);
      } else if (format === "excel") {
        await saveXLSX(organization.id, project.id, job);
      }

      trackCoreFeatureEvent("automation_run_results_downloaded", {
        org: organization.name,
        project: project.name,
        automation_run_id: job.id,
        automation_type: job.type,
        automation_title: job.title,
        automation_completed_on:
          job.status === "completed" ? job.updatedAt : undefined,
        download_format: format,
        feature_area: "automation_runner",
      });
    } catch (error) {
      console.error("Error downloading automation results:", error);
    }
  };

  const handleConfirmDeleteJob = async () => {
    if (!jobToDelete) return;

    try {
      setIsDeletePending(true);

      await deleteProjectAutomationJob(
        organization.id,
        project.id,
        jobToDelete.automationId,
        jobToDelete.id,
      );

      trackCoreFeatureEvent("automation_run_deleted", {
        org: organization.name,
        project: project.name,
        automation_run_id: jobToDelete.id,
        automation_type: jobToDelete.type,
        automation_title: jobToDelete.title,
        automation_completed_on:
          jobToDelete.status === "completed"
            ? jobToDelete.updatedAt
            : undefined,
        feature_area: "automation_runner",
      });

      void queryClient.invalidateQueries({
        queryKey: projectAutomationJobsQueryKey(
          organization.id,
          project.id,
          jobToDelete.automationId,
        ),
      });
      void queryClient.invalidateQueries({
        queryKey: ["allProjectAutomationJobs", organization.id, project.id],
      });
      setJobToDelete(null);
    } catch (error) {
      console.error("Error deleting job:", error);
    } finally {
      setIsDeletePending(false);
    }
  };

  const outcomeJobsViewProps: OutcomeJobsViewProps = {
    jobs: automationJobs,
    organization,
    projectId: project.id,
    jobUserIds,
    getDisplayType: (type) =>
      getAutomationDisplayType(type, displayMap, keyMap),
    onToggle: navigateToJobDetail,
    onEdit: (automationId) => router.push(buildEditHref(automationId)),
    onDownload: (job, format) => downloadJobAs(job, format),
    onDelete: (job) => setJobToDelete(job),
  };

  return (
    <>
      <ConfirmPopup
        open={jobToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setJobToDelete(null);
        }}
        title={t("deleteJob")}
        description={t("confirmJobDelete")}
        confirmLabel={t("delete")}
        confirmingLabel={t("delete")}
        cancelLabel={t("cancel")}
        onConfirm={handleConfirmDeleteJob}
        isPending={isDeletePending}
        confirmVariant="destructive"
      />

      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        {aboveContent ? <div className="mb-6">{aboveContent}</div> : null}

        <div
          className={
            aboveContent
              ? "flex min-h-[40vh] flex-col gap-4"
              : pinnedPaginationSectionClass
          }
        >
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
            <SectionHeader
              title={
                recent ? t("recentOutputs") : tSidebar("automationsOutcome")
              }
              subtitle={recent ? undefined : t("completedAutomations")}
            />
            <AutomationsToolbar
              showSearch={showSearch}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              showViewAll={showViewAll}
              viewMode={viewMode}
              setViewMode={setViewMode}
              activeOrder={activeOrder}
              onOrderSelect={setActiveOrder}
              showOrderControl={!recent}
            >
              {recent && (
                <Link
                  href={buildProjectUrl({
                    orgId: organization.id,
                    projectId: project.id,
                    path: "/automations/outcome",
                  })}
                  className="flex items-center gap-1.5 text-sm font-medium text-sky-700 transition-colors hover:text-sky-800"
                >
                  <CheckSquareIcon className="size-4 shrink-0" />
                  {t("viewOutputs")}
                </Link>
              )}
              {!recent && rbsCategories.length > 0 && (
                <RbsCategoryCombobox
                  options={[
                    { value: "all", label: t("allCategories") },
                    ...rbsCategories.map((cat) => ({
                      value: cat.key,
                      label: cat.name,
                    })),
                  ]}
                  value={rbsCategoryFilter}
                  onChange={setRbsCategoryFilter}
                  placeholder={t("allCategories")}
                  triggerClassName="h-9 w-56"
                />
              )}
            </AutomationsToolbar>
          </div>

          {isLoadingJobs ? (
            <div className="flex h-64 items-center justify-center">
              <Spinner />
            </div>
          ) : automationJobs.length === 0 &&
            !debouncedSearchTerm &&
            rbsCategoryFilter === "all" ? (
            <EmptyState>{t("noJobsFound")}</EmptyState>
          ) : automationJobs.length === 0 ? (
            <EmptyState className="py-8">{t("noJobsMatchFilters")}</EmptyState>
          ) : viewMode === "grid" ? (
            <OutcomeJobsGrid {...outcomeJobsViewProps} />
          ) : (
            <OutcomeJobsTable {...outcomeJobsViewProps} />
          )}

          {!recent && (
            <Pagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pinned
            />
          )}
        </div>
      </div>
    </>
  );
};
