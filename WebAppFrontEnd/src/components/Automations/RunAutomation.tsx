"use client";

import { createAutomationJob } from "@/app/api/orgs/[orgId]/projects/[projectId]/automations/api";
import { BackButton } from "@/components/Automations/BackButton";
import { ProjectFileTreeSelector } from "@/components/ProjectFileTreeSelector";
import { ConfirmPopup } from "@/components/confirm-popup";
import { Spinner } from "@/components/shared/spinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserDisplayName } from "@/components/users/UserDisplayName";
import type { Organization, Project } from "@/db";
import { useAnalytics } from "@/hooks/use-analytics";
import { buildProjectUrl } from "@/lib/navigation";
import { useOrgAutomation } from "@/modules/automations/queries/useOrgAutomation";
import { projectAutomationJobsQueryKey } from "@/modules/automationsJobs/queries/useProjectAutomationJobs";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

export { RunAutomation };

type RunAutomationProps = {
  org: Organization;
  project: Project;
  automationId: string;
  /** Where "Return to Main Page" goes. */
  backHref: string;
};

const formatDate = (value: string) => new Date(value).toLocaleDateString();

const RunAutomation: React.FC<RunAutomationProps> = ({
  org,
  project,
  automationId,
  backHref,
}) => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { trackCoreFeatureEvent } = useAnalytics();

  const { data: detail, isLoading } = useOrgAutomation(org.id, automationId);
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const editHref = `${buildProjectUrl({
    orgId: org.id,
    projectId: project.id,
    path: "/automations/builder",
  })}?id=${encodeURIComponent(automationId)}`;

  const runJob = async () => {
    if (selectedFiles.length === 0) return;

    setIsProcessing(true);
    try {
      const result = await createAutomationJob(
        org.id,
        project.id,
        automationId,
        {
          selectedFiles,
        },
      );

      trackCoreFeatureEvent("automation_run_started", {
        org: org.name,
        project: project.name,
        automation_id: automationId,
        automation_run_id: result.jobId,
        automation_type: detail?.type,
        automation_title: detail?.title,
        files_count: selectedFiles.length,
        feature_area: "automation_runner",
      });

      await queryClient.invalidateQueries({
        queryKey: ["allProjectAutomationJobs", org.id, project.id],
      });

      router.push(
        buildProjectUrl({
          orgId: org.id,
          projectId: project.id,
          path: "/automations/outcome",
        }),
      );
    } catch (error) {
      console.error("Error running automation:", error);
      setIsProcessing(false);
      setConfirmOpen(false);
    }
  };

  if (isLoading || !detail) {
    return (
      <div className="flex h-48 items-center justify-center p-6">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="w-full p-6">
      <BackButton href={backHref} className="mb-6" />

      <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">
        {detail.title}
      </h1>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-2xl text-slate-600 dark:text-slate-300">
          {detail.description}
        </p>
        <div className="space-y-1 text-right text-xs text-slate-500 dark:text-slate-400">
          <div>
            {t("lastModifiedBy")}:{" "}
            <UserDisplayName
              orgId={org.id}
              userId={detail.updatedBy}
              userIds={[detail.createdBy, detail.updatedBy]}
            />{" "}
            {t("onLabel")}: {formatDate(detail.lastModified)}
          </div>
          <div>
            {t("createdByLabel")}:{" "}
            <UserDisplayName
              orgId={org.id}
              userId={detail.createdBy}
              userIds={[detail.createdBy, detail.updatedBy]}
            />{" "}
            {t("onLabel")}: {formatDate(detail.createdAt)}
          </div>
        </div>
      </div>

      {/* Files to be analyzed */}
      <div className="mt-6 overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {t("filesToBeAnalyzed")}
          </h2>
          <Badge className="bg-sky-100 text-slate-700 dark:bg-sky-900/40 dark:text-sky-200">
            {t("filesSelected", { count: selectedFiles.length })}
          </Badge>
        </div>
        <div className="p-4">
          <ProjectFileTreeSelector
            orgId={org.id}
            projectId={project.id}
            onSelectionChange={setSelectedFiles}
            selectedFiles={selectedFiles}
            allowFilePreviews={false}
            variant="inline"
          />
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(editHref)}
        >
          {t("edit")}
        </Button>
        <Button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={selectedFiles.length === 0}
          className="bg-primary hover:bg-primary-hover"
        >
          {t("run")}
        </Button>
      </div>

      <ConfirmPopup
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("confirmRunTitle")}
        description={t("confirmRunDescription")}
        confirmLabel={t("run")}
        confirmingLabel={t("processing")}
        cancelLabel={t("cancel")}
        onConfirm={runJob}
        isPending={isProcessing}
        confirmVariant="default"
      />
    </div>
  );
};
