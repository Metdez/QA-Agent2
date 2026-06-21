"use client";

import {
  createOrgAutomation,
  deleteOrgAutomation,
  getOrgAutomation,
} from "@/app/api/orgs/[orgId]/automations/api";
import { ConfirmPopup } from "@/components/confirm-popup";
import { BuildIcon } from "@/components/icons/BuildIcon";
import { LibraryIcon } from "@/components/icons/LibraryIcon";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Pagination,
  pinnedPaginationSectionClass,
} from "@/components/shared/pagination";
import { SectionHeader } from "@/components/shared/section-header";
import { Spinner } from "@/components/shared/spinner";
import { RbsCategoryCombobox } from "./RbsCategoryCombobox";
import { Organization, Project } from "@/db";
import { buildOrgUrl, buildProjectUrl } from "@/lib/navigation";
import { useAutomationTypeInfo } from "@/modules/automations/automationTypeInfo";
import type { OrgAutomationListItem } from "@/modules/automations/orgAutomationS3";
import { useOrgAutomations } from "@/modules/automations/queries/useOrgAutomations";
import { useRbsCategoryOptions } from "@/modules/automations/rbsCategoryInfo";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import type { AutomationOrderKey } from "./automationOrdering";
import { AutomationsTable } from "./AutomationsTable";
import { AutomationsToolbar } from "./AutomationsToolbar";
import { AvailableAutomationCard } from "./AvailableAutomationCard";
import { downloadOrgAutomationFile } from "./downloadOrgAutomation";
import { usePersistentViewMode } from "./usePersistentViewMode";
import type { ViewMode } from "./viewMode";

export { AvailableAutomationsSection };

type AvailableAutomationsSectionProps = {
  org: Organization;
  project?: Project;
  showViewAll?: boolean;
  showSearch?: boolean;
  showCreateButton?: boolean;
  defaultViewMode?: ViewMode;
  viewModeCookieName: string;
  pinnedPagination?: boolean;
  recent?: boolean;
};

const RECENT_LIMIT = 3;

const AvailableAutomationsSection: React.FC<
  AvailableAutomationsSectionProps
> = ({
  org,
  project,
  showViewAll = false,
  showSearch = false,
  showCreateButton = false,
  defaultViewMode = "list",
  viewModeCookieName,
  pinnedPagination = false,
  recent = false,
}) => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { displayMap, keyMap } = useAutomationTypeInfo("automationTypes");

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchTerm.trim(), 300);
  const [rbsCategoryFilter, setRbsCategoryFilter] = useState<string>("all");
  const [activeOrder, setActiveOrder] = useState<AutomationOrderKey | null>(
    null,
  );
  const { data, isLoading, page, setPage, pageSize, setPageSize } =
    useOrgAutomations(org.id, {
      limit: recent ? RECENT_LIMIT : undefined,
      filters: {
        search: debouncedSearchTerm || undefined,
        rbsCategory:
          rbsCategoryFilter !== "all" ? rbsCategoryFilter : undefined,
        orderBy: activeOrder ?? undefined,
      },
    });

  const automations = data?.automations ?? [];
  const total = data?.total ?? 0;
  const rbsCategories = useRbsCategoryOptions();
  const [viewMode, setViewMode] = usePersistentViewMode(
    viewModeCookieName,
    defaultViewMode,
  );

  const [selectedAutomation, setSelectedAutomation] =
    useState<OrgAutomationListItem | null>(null);
  const [isDeletePending, setIsDeletePending] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const showAuthor = true;

  const authorUserIds = useMemo(
    () => automations.map((automation) => automation.createdBy),
    [automations],
  );

  const automationsBasePath = project
    ? buildProjectUrl({
        orgId: org.id,
        projectId: project.id,
        path: "/automations",
      })
    : buildOrgUrl(org.id, "/automations");

  const buildCreateHref = `${automationsBasePath}/builder`;
  const buildEditHref = (automationId: string) =>
    `${automationsBasePath}/builder/${encodeURIComponent(automationId)}`;
  const buildRunHref = (automationId: string) =>
    `${automationsBasePath}/run/${encodeURIComponent(automationId)}`;

  const handleAutomationSelect = (automation: OrgAutomationListItem) =>
    router.push(buildRunHref(automation.id));

  const handleDuplicate = async (automation: OrgAutomationListItem) => {
    try {
      const full = await getOrgAutomation(org.id, automation.id);
      await createOrgAutomation(org.id, {
        title: t("copyOf", { title: automation.title }),
        type: full.type,
        topics: full.topics,
        isAdvanced: full.isAdvanced,
        description: full.description,
        rbsCategory: full.rbsCategory,
      });
      void queryClient.invalidateQueries({
        queryKey: ["orgAutomations", org.id],
      });
    } catch (error) {
      console.error("Error duplicating automation:", error);
    }
  };

  const handleDeleteAutomation = (automation: OrgAutomationListItem) => {
    setSelectedAutomation(automation);
    setIsDeleteOpen(true);
  };

  const handleConfirmDeleteAutomation = async () => {
    if (!selectedAutomation) return;

    try {
      setIsDeletePending(true);
      await deleteOrgAutomation(org.id, selectedAutomation.id);
      void queryClient.invalidateQueries({
        queryKey: ["orgAutomations", org.id],
      });
      closeDelete();
    } catch (error) {
      console.error("Error deleting automation:", error);
    } finally {
      setIsDeletePending(false);
    }
  };

  const closeDelete = () => {
    setIsDeleteOpen(false);
    setSelectedAutomation(null);
    setIsDeletePending(false);
  };

  const handleDownload = (
    automation: OrgAutomationListItem,
    format: "xlsx" | "csv" | "ods",
  ) => {
    void downloadOrgAutomationFile({ orgId: org.id, automation, format });
  };

  return (
    <>
      <ConfirmPopup
        open={isDeleteOpen}
        onOpenChange={(open) => (open ? setIsDeleteOpen(true) : closeDelete())}
        title={t("deleteAutomation")}
        description={t("confirmDelete", {
          name: selectedAutomation?.title ?? "",
        })}
        confirmLabel={t("delete")}
        confirmingLabel={t("delete")}
        cancelLabel={t("cancel")}
        onConfirm={handleConfirmDeleteAutomation}
        isPending={isDeletePending}
        confirmVariant="destructive"
      />

      <section
        className={
          pinnedPagination
            ? pinnedPaginationSectionClass
            : "flex flex-col gap-4"
        }
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <SectionHeader
            title={recent ? t("recentAutomations") : t("availableAutomations")}
            subtitle={!recent && project ? t("selectAutomationJob") : undefined}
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
            {showCreateButton && (
              <button
                onClick={() => router.push(buildCreateHref)}
                className="flex items-center gap-1.5 rounded-md border border-sky-700 px-3 py-1.5 text-sm font-medium text-sky-700 transition-colors hover:bg-sky-50"
              >
                <BuildIcon className="size-4 shrink-0" />
                {t("createNewAutomation")}
              </button>
            )}
            {recent && (
              <Link
                href={`${automationsBasePath}/library`}
                className="flex items-center gap-1.5 text-sm font-medium text-sky-700 transition-colors hover:text-sky-800"
              >
                <LibraryIcon className="size-4 shrink-0" />
                {t("viewLibrary")}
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

        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <Spinner />
          </div>
        ) : automations.length === 0 &&
          !debouncedSearchTerm &&
          rbsCategoryFilter === "all" ? (
          <EmptyState>{t("noAutomations")}</EmptyState>
        ) : automations.length === 0 ? (
          <EmptyState className="py-8">{t("noAutomationsFound")}</EmptyState>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {automations.map((automation) => {
              const typeKey = keyMap[automation.type] || automation.type;
              const displayType = displayMap[typeKey] || automation.type;
              return (
                <AvailableAutomationCard
                  key={automation.id}
                  automation={automation}
                  orgId={org.id}
                  authorUserIds={authorUserIds}
                  displayType={displayType}
                  onRun={project ? handleAutomationSelect : undefined}
                  onEdit={(a) => router.push(buildEditHref(a.id))}
                  onDuplicate={handleDuplicate}
                  onDelete={handleDeleteAutomation}
                  onDownload={handleDownload}
                />
              );
            })}
          </div>
        ) : (
          <AutomationsTable
            automations={automations}
            orgId={org.id}
            authorUserIds={authorUserIds}
            displayMap={displayMap}
            keyMap={keyMap}
            showAuthor={showAuthor}
            onSelect={project ? handleAutomationSelect : undefined}
            onEdit={(automation) => router.push(buildEditHref(automation.id))}
            onDuplicate={handleDuplicate}
            onDelete={handleDeleteAutomation}
            onDownload={handleDownload}
          />
        )}

        {!recent && (
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pinned={pinnedPagination}
          />
        )}
      </section>
    </>
  );
};
