"use client";

import { deleteProjectAutomationJob } from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import { useProjectAutomationJobResults } from "@/modules/automationsJobs/queries/useProjectAutomationJobResults";
import { BackButton } from "@/components/Automations/BackButton";
import {
  type SelectedSource,
  SourcesPanel,
  type SourcesPanelData,
  type UsedSource,
} from "@/components/Chat/projectChat/SourcesPanel";
import { ConfirmPopup } from "@/components/confirm-popup";
import { DocumentLayoutWrapper } from "@/components/document-preview/document-layout-wrapper";
import { useDocumentLayoutContext } from "@/components/document-preview/document-preview-context";
import { DownloadFormatMenu } from "@/components/shared/download-format-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSidebar } from "@/components/ui/sidebar";
import { Spinner } from "@/components/shared/spinner";
import type { AutomationType, Organization, Project } from "@/db";
import { useSelectedFileNames } from "@/hooks/useSelectedFileNames";
import { UserDisplayName } from "@/components/users/UserDisplayName";
import {
  ArrowDownTrayIcon,
  LinkIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { generateCSVs, generatePDF } from "./download";
import { ProjectRiskSynthesis } from "./ExpandedResultRow";
import { saveXLSX } from "./saveXLSX";
import { topicSlug, useSharedTopic } from "./useSharedTopic";
import type {
  AutomationJob,
  FileVersionMapping,
  SourceContext,
  TopicSynthesisResponse,
} from "./types";

export { AutomationJobDetailView };

const JOB_DOWNLOAD_OPTIONS = [
  { value: "pdf-detailed" as const, label: "PDF Full Report (.pdf)" },
  { value: "pdf-short" as const, label: "PDF Summaries (.pdf)" },
  { value: "excel" as const, label: "Excel (.xlsx)" },
  { value: "table" as const, label: "CSV (.csv)" },
] as const;

type JobForDetail = {
  id: string;
  automationId: string;
  title: string;
  type: AutomationType;
  status: string;
  createdAt: string;
  updatedAt: string;
  selectedFiles: string[];
  ranBy: string;
  automationTitle: string;
  automationType: AutomationType;
  automationDescription: string;
};

type AutomationJobDetailViewProps = {
  job: JobForDetail;
  organization: Organization;
  project: Project;
  backHref: string;
};

function buildSourcesPanelData(
  contexts: SourceContext[],
  fileVersionMappings: FileVersionMapping[],
): SourcesPanelData {
  const mappingByPath = new Map(fileVersionMappings.map((m) => [m.path, m]));

  const usedSources: UsedSource[] = contexts.map((ctx) => {
    const mapping = mappingByPath.get(ctx.file_name);
    return {
      documentVersion: {
        id: mapping?.versionId ?? "",
        documentId: mapping?.documentId ?? "",
        path: ctx.file_name,
      },
      subchunk: {
        content: ctx.matched_subchunk.content,
        headings: ctx.matched_subchunk.headings,
        provenance: ctx.matched_subchunk.provenance,
      },
    };
  });

  const selectedSources: SelectedSource[] = fileVersionMappings.map((m) => ({
    documentVersion: {
      id: m.versionId,
      documentId: m.documentId,
      path: m.path,
    },
  }));

  return { usedSources, selectedSources };
}

const AutomationJobDetailView: React.FC<AutomationJobDetailViewProps> = ({
  job,
  organization,
  project,
  backHref,
}) => {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();

  const { data: jobResults, isLoading } = useProjectAutomationJobResults(
    organization.id,
    project.id,
    job.automationId,
    job.id,
  );
  const topicSyntheses = jobResults?.topicSyntheses ?? null;
  const fileVersionMappings = jobResults?.fileVersionMappings ?? [];

  const { expandedTopics, toggleTopic, sectionRef } =
    useSharedTopic(topicSyntheses);

  const [activeSidePanelData, setActiveSidePanelData] =
    useState<SourcesPanelData | null>(null);
  const [isFilesSheetOpen, setIsFilesSheetOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeletePending, setIsDeletePending] = useState(false);
  const [autoCollapsedSidebar, setAutoCollapsedSidebar] = useState(false);

  const { handleDocumentOpen, openSidePanel, closeSidePanel, closeMainPanel } =
    useDocumentLayoutContext();
  const {
    isMobile,
    open: isAppSidebarOpen,
    setOpen: setAppSidebarOpen,
  } = useSidebar();

  const selectedFileNames = useSelectedFileNames(
    organization.id,
    project.id,
    job.selectedFiles,
  );

  const copyToClipboard = (url: string) => {
    void navigator.clipboard
      .writeText(url)
      .then(() => toast.success(t("linkCopied")));
  };

  const handleShareJob = () =>
    copyToClipboard(window.location.origin + pathname);

  const handleShareTopic = (topic: string) =>
    copyToClipboard(`${window.location.origin}${pathname}#${topicSlug(topic)}`);

  const handleViewSources = useCallback(
    (contexts: SourceContext[]) => {
      const data = buildSourcesPanelData(contexts, fileVersionMappings);
      setActiveSidePanelData(data);
      if (!isMobile && isAppSidebarOpen) {
        setAppSidebarOpen(false);
        setAutoCollapsedSidebar(true);
      }
      openSidePanel();
    },
    [
      fileVersionMappings,
      isAppSidebarOpen,
      isMobile,
      openSidePanel,
      setAppSidebarOpen,
    ],
  );

  const handleDelete = async () => {
    setIsDeletePending(true);
    try {
      await deleteProjectAutomationJob(
        organization.id,
        project.id,
        job.automationId,
        job.id,
      );
      router.push(backHref);
    } catch (error) {
      console.error("Error deleting job:", error);
    } finally {
      setIsDeletePending(false);
    }
  };

  const handleDownload = async (
    format: "pdf-detailed" | "pdf-short" | "excel" | "table",
  ) => {
    const jobForDownload: AutomationJob = {
      ...job,
      projectName: project.displayName,
      status: job.status as AutomationJob["status"],
      topicSyntheses: topicSyntheses ?? undefined,
      fileVersionMappings,
    };
    try {
      if (format === "pdf-detailed" || format === "pdf-short") {
        await generatePDF({
          orgId: organization.id,
          projectId: project.id,
          selectedJobForDownload: jobForDownload,
          isShort: format === "pdf-short",
        });
      } else if (format === "table") {
        await generateCSVs(organization.id, project.id, jobForDownload);
      } else if (format === "excel") {
        await saveXLSX(organization.id, project.id, jobForDownload);
      }
    } catch (error) {
      console.error("Error downloading results:", error);
    }
  };

  const mainPanel = (
    <div className="min-h-0 flex-[1_0_0] overflow-y-auto p-6">
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">
            {job.title}
          </h1>
          {job.automationDescription && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {job.automationDescription}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setIsFilesSheetOpen(true)}
          className="shrink-0 inline-flex items-center rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {t("viewNUsedFiles", { count: job.selectedFiles.length })}
        </button>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Spinner />
        </div>
      ) : topicSyntheses && topicSyntheses.length > 0 ? (
        <div className="space-y-3">
          {topicSyntheses.map((ts, index) => (
            <div
              key={index}
              id={topicSlug(ts.topic)}
              ref={sectionRef}
              className="overflow-hidden rounded-lg shadow-sm"
            >
              <div
                onClick={() => toggleTopic(ts.topic)}
                className="flex cursor-pointer items-center justify-between bg-sky-700 px-5 py-4 text-white hover:bg-sky-800"
              >
                <span className="text-lg font-semibold">{ts.topic}</span>
                <ChevronDownIcon
                  className={`h-5 w-5 transition-transform ${
                    expandedTopics[ts.topic] ? "rotate-180" : ""
                  }`}
                />
              </div>
              {expandedTopics[ts.topic] && (
                <ProjectRiskSynthesis
                  topicSynthesis={ts}
                  job={
                    {
                      id: job.id,
                      automationId: job.automationId,
                    } as AutomationJob
                  }
                  expandedTopics={{ [`${job.id}-${ts.topic}`]: true }}
                  organization={organization.id}
                  projectId={project.id}
                  onViewSources={handleViewSources}
                  onCopyLink={() => handleShareTopic(ts.topic)}
                />
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-slate-500 dark:text-slate-400">{t("noJobsFound")}</p>
      )}

      {!isLoading && (
        <div className="mt-6 flex flex-wrap gap-x-8 gap-y-1 border-t border-slate-100 pt-4 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          <div>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {t("completedAt")}:
            </span>{" "}
            {new Date(job.createdAt).toLocaleString()}
          </div>
          <div>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {t("ranBy")}:
            </span>{" "}
            <UserDisplayName
              orgId={organization.id}
              userId={job.ranBy}
              userIds={[job.ranBy]}
            />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <ConfirmPopup
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={t("deleteJob")}
        description={t("confirmJobDelete")}
        confirmLabel={t("delete")}
        confirmingLabel={t("delete")}
        cancelLabel={t("cancel")}
        onConfirm={handleDelete}
        isPending={isDeletePending}
        confirmVariant="destructive"
      />

      <Sheet open={isFilesSheetOpen} onOpenChange={setIsFilesSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {t("automationResults.viewSelectedFiles")} (
              {job.selectedFiles.length})
            </SheetTitle>
          </SheetHeader>
          <ul className="mt-4 space-y-2 overflow-y-auto px-1">
            {selectedFileNames.map((name, i) => (
              <li
                key={i}
                className="truncate rounded-md px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200 dark:text-slate-300 dark:ring-slate-700"
              >
                {name}
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>

      <div className="flex h-full flex-col">
        <div className="shrink-0 px-6 pt-6 pb-0">
          <div className="mb-4 flex items-center gap-3">
            <BackButton href={backHref} />
            <span className="inline-flex rounded-md bg-sky-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-sky-900/40 dark:text-sky-200">
              {job.automationType}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <DownloadFormatMenu
                options={JOB_DOWNLOAD_OPTIONS}
                onSelect={(format) => handleDownload(format)}
              >
                <button
                  type="button"
                  className="p-1 text-slate-400 transition-colors hover:text-blue-600"
                  title={t("download")}
                >
                  <ArrowDownTrayIcon className="h-5 w-5" />
                </button>
              </DownloadFormatMenu>

              <button
                type="button"
                onClick={handleShareJob}
                className="p-1 text-slate-400 transition-colors hover:text-blue-600"
                title={t("share")}
              >
                <LinkIcon className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="p-1 text-slate-400 transition-colors hover:text-red-600"
                title={t("delete")}
              >
                <TrashIcon className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        <DocumentLayoutWrapper
          className="min-h-0 flex-1"
          MainPanel={mainPanel}
          SidePanel={
            activeSidePanelData ? (
              <SourcesPanel
                data={activeSidePanelData}
                onClose={() => {
                  setActiveSidePanelData(null);
                  closeSidePanel();
                  if (autoCollapsedSidebar) {
                    setAppSidebarOpen(true);
                    setAutoCollapsedSidebar(false);
                  }
                }}
                onDocumentClick={async ({
                  documentId,
                  versionId,
                  fileName,
                  pages,
                  provenance,
                }) => {
                  closeMainPanel();
                  openSidePanel();
                  await handleDocumentOpen({
                    documentId,
                    versionId,
                    fileName,
                    initialPages: pages,
                    provenance,
                  });
                }}
              />
            ) : undefined
          }
        />
      </div>
    </>
  );
};
