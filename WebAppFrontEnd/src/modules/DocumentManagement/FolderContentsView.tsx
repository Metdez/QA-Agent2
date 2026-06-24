"use client";

import {
  confirmVersionUpload,
  DocumentItem,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { BranchHoverCard } from "@/components/BranchHoverCard/BranchHoverCard";
import { SourceItem } from "@/components/BranchHoverCard/SourceItem";
import { useDocumentLayoutContext } from "@/components/document-preview/document-preview-context";
import { InformationHoverCard } from "@/components/InformationHoverCard/InformationHoverCard";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  type AddedFileStatus,
  type Organization,
  type Project,
} from "@/db/schema";
import { computeDocumentOrigins } from "@/modules/document/computeDocumentOrigins";
import { FileNode, isFolder, TreeNode } from "@/utils/file-tree";
import { Separator } from "@radix-ui/react-separator";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle,
  FileText,
  FileWarning,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef } from "react";
import type { DocumentSource } from "../document/DocumentTree/types";
import { FileActions } from "./FileActions/FileActions";
import { FolderCollapsible } from "./FolderCollapsible";
import { useIntegrationLabels } from "./queries/useIntegrationLabels";
import { useUploads } from "./UploadsContext";

export { FileRow, FolderContentsView };
export type { FolderContentsViewProps };

interface FolderContentsViewProps {
  documents: TreeNode<DocumentItem>[];
  currentPath: string;
  org: Pick<Organization, "id" | "name">;
  project: Pick<Project, "id" | "name">;
  level?: number;
  developerMode?: boolean;
}

const FolderContentsView: React.FC<FolderContentsViewProps> = ({
  documents,
  currentPath,
  org,
  project,
  level = 0,
  developerMode,
}) => {
  const { data: labelsById, isLoading: labelsLoading } = useIntegrationLabels({
    orgId: org.id,
    projectId: project.id,
  });

  return documents.map((node) =>
    isFolder(node) ? (
      <FolderCollapsible
        key={node.name}
        folder={node}
        currentPath={currentPath}
        org={org}
        project={project}
        level={level}
        developerMode={developerMode}
      />
    ) : (
      <FileRow
        key={node.name}
        node={node}
        org={org}
        project={project}
        level={level}
        labelsById={labelsById ?? {}}
        labelsLoading={labelsLoading}
        developerMode={developerMode}
      />
    ),
  );
};

type FileRowProps = {
  node: FileNode<DocumentItem>;
  org: Pick<Organization, "id" | "name">;
  project: Pick<Project, "id" | "name">;
  level: number;
  labelsById: Record<string, string>;
  labelsLoading: boolean;
  developerMode?: boolean;
};

const FileRow: React.FC<FileRowProps> = ({
  node,
  org,
  project,
  level,
  labelsById,
  labelsLoading,
  developerMode,
}) => {
  const { item: file } = node;
  const isMobile = useSidebar().isMobile;
  const { handleDocumentOpen, closeMainPanel } = useDocumentLayoutContext();
  const t = useTranslations();

  const representative = file.documentVersions[0];

  const origins = useMemo<DocumentSource[]>(
    () =>
      computeDocumentOrigins(file.documentVersions, labelsById, {
        autodesk: t("integrations.autodesk.name"),
        microsoft: t("integrations.microsoft.name"),
      }),
    [file.documentVersions, labelsById, t],
  );

  return (
    <TableRow className={!file.isReady ? "opacity-50" : ""}>
      <TableCell
        style={{ paddingLeft: `${24 + level * 16}px` }}
        className="flex cursor-pointer items-center gap-2 rounded transition-colors"
        onClick={() => {
          if (isMobile) closeMainPanel();
          handleDocumentOpen({
            documentId: representative.documentId,
            versionId: representative.documentVersionId,
            fileName: node.name,
            incompatibleReason:
              file.status === "INCOMPATIBLE" ? file.error : undefined,
          });
        }}
      >
        <FileText className="size-4 flex-shrink-0 text-slate-500" />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex">
            <span className="no-scrollbar w-0 flex-1 overflow-scroll whitespace-nowrap">
              {node.name}
            </span>
          </div>
          <StatusIndicator
            node={node}
            orgId={org.id}
            projectId={project.id}
            developerMode={developerMode}
          />
          {file.awsJobId && developerMode && (
            <a
              target="_blank"
              href={`https://us-east-1.console.aws.amazon.com/batch/home?region=us-east-1#jobs/ec2/detail/${file.awsJobId}`}
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              <Button variant="outline" size="sm" className="h-6 px-2 text-xs">
                Go to AWS batch job
              </Button>
            </a>
          )}
        </div>
        <div
          className="flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          {origins.length > 0 && (
            <BranchHoverCard
              openDelay={100}
              triggerClassName="text-black dark:text-white"
            >
              {labelsLoading && <Loader2 className="size-3 animate-spin" />}
              {origins.map((source) => (
                <SourceItem
                  key={`${source.kind}-${source.integrationId ?? "local"}`}
                  source={source}
                />
              ))}
            </BranchHoverCard>
          )}
          {origins.length > 0 && file.similarDocumentVersions.length > 0 && (
            <Separator className="h-4 w-px bg-slate-200" />
          )}
          {file.similarDocumentVersions.length > 0 && (
            <InformationHoverCard openDelay={100}>
              <div className="flex flex-col gap-1 max-w-6xl">
                <span className="text-xs font-medium">
                  {t("fileManager.similarVersions", {
                    count: file.similarDocumentVersions.length,
                  })}
                </span>
                <ul className="list-inside list-disc text-xs text-slate-600 dark:text-slate-300">
                  {file.similarDocumentVersions.map((v, index) => (
                    <li
                      key={`${v.path}-${index}`}
                      className="truncate"
                      title={v.path ?? "(unknown path)"}
                    >
                      {v.path ?? "(unknown path)"}
                    </li>
                  ))}
                </ul>
              </div>
            </InformationHoverCard>
          )}
          {(origins.length > 0 || file.similarDocumentVersions.length > 0) && (
            <Separator className="h-4 w-px bg-slate-200" />
          )}
          <FileActions
            file={file}
            org={org}
            project={project}
            origins={origins}
          />
        </div>
      </TableCell>
    </TableRow>
  );
};

type StatusIndicatorProps = Omit<
  FileRowProps,
  "level" | "labelsById" | "labelsLoading" | "org" | "project"
> & {
  orgId: string;
  projectId: string;
};

const StatusIndicator = (props: StatusIndicatorProps) => {
  const StatusComponentMap: Record<
    AddedFileStatus,
    React.FC<StatusIndicatorProps>
  > = {
    PROCESSING: ProcessingStatus,
    ERROR: ErrorIndicator,
    COMPLETE: CompleteStatusIndicator,
    UPLOADING: UploadingStatusIndicator,
    INCOMPATIBLE: IncompatibleStatusIndicator,
  };
  const {
    item: { status },
  } = props.node;
  if (!status) return null;
  const StatusComponent = StatusComponentMap[status];
  return <StatusComponent {...props} />;
};

const CompleteStatusIndicator = ({
  node: file,
  orgId,
  projectId,
  developerMode,
}: StatusIndicatorProps) => {
  const t = useTranslations();

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1">
        <CheckCircle className="size-3 text-green-600 dark:text-green-400" />
        <span className="text-xs text-green-600 dark:text-green-400">
          {t("fileManager.fileStatus.complete")}
        </span>
      </div>
      {developerMode && (
        <RetryButton node={file} orgId={orgId} projectId={projectId} />
      )}
    </div>
  );
};

const IncompatibleStatusIndicator = ({ node }: StatusIndicatorProps) => {
  const t = useTranslations();

  return (
    <div className="flex items-center gap-1">
      <FileWarning className="size-3 text-amber-600 dark:text-amber-400" />
      <span className="text-xs text-amber-600 dark:text-amber-400">
        {t("fileManager.fileStatus.incompatible")}
        {node.item.error && ` - ${t(`fileManager.${node.item.error}`)}`}
      </span>
    </div>
  );
};

const ProcessingStatus = ({}: StatusIndicatorProps) => {
  const t = useTranslations();

  return (
    <div className="flex items-center gap-1">
      <Loader2 className="size-3 animate-spin text-yellow-500 dark:text-yellow-400" />
      <span className="text-xs text-yellow-600 dark:text-yellow-400">
        {t("fileManager.fileStatus.processing")}
      </span>
    </div>
  );
};

const ErrorIndicator = ({ node, orgId, projectId }: StatusIndicatorProps) => {
  const t = useTranslations();

  return (
    <div className="flex items-center gap-2 text-xs">
      <div className="flex items-center gap-1 text-red-600 dark:text-red-400">
        <FileWarning className="size-3" />
        {t("fileManager.fileStatus.error")} - {node.item.error}
      </div>
      <div className="flex items-center gap-1">
        <RetryButton node={node} orgId={orgId} projectId={projectId} />
      </div>
    </div>
  );
};

const UploadingStatusIndicator = ({
  node,
  orgId,
  projectId,
}: StatusIndicatorProps) => {
  const t = useTranslations();
  const { enqueueFiles } = useUploads();
  const inputRef = useRef<HTMLInputElement>(null);

  const isStale = node.item.isUploadStale ?? false;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const currentPath = node.item.path.split("/").slice(0, -1);
    enqueueFiles(orgId, projectId, currentPath, [file], true);
    e.target.value = "";
  };

  if (!isStale) {
    return (
      <div className="flex items-center gap-1">
        <Loader2 className="size-3 animate-spin text-blue-500 dark:text-blue-400" />
        <span className="text-xs text-blue-600 dark:text-blue-400">
          {t("fileManager.fileStatus.uploading")}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 text-xs">
      <div className="flex items-center gap-1 text-red-600 dark:text-red-400">
        <FileWarning className="size-3" />
        {t("fileManager.uploadFailed")}
      </div>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        variant="outline"
        size="sm"
        className="h-6 px-2 text-xs"
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
      >
        <RotateCcw className="mr-1 size-3" />
        {t("fileManager.retryUpload")}
      </Button>
    </div>
  );
};

const RetryButton = ({
  node: file,
  orgId,
  projectId,
}: StatusIndicatorProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();

  const refreshFileTree = () =>
    queryClient.invalidateQueries({
      queryKey: ["projectDocuments", orgId, projectId],
    });

  const retryMutation = useMutation({
    mutationFn: () =>
      confirmVersionUpload(
        orgId,
        projectId,
        file.item.documentVersions[0].documentId,
        file.item.documentVersions[0].documentVersionId,
      ),
    onSuccess: () => refreshFileTree(),
  });

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={retryMutation.isPending}
      onClick={(e) => {
        e.stopPropagation();
        retryMutation.mutate();
      }}
      className="h-6 px-2 text-xs"
    >
      {retryMutation.isPending ? (
        <Loader2 className="mr-1 size-3 animate-spin" />
      ) : (
        <RotateCcw className="mr-1 size-3" />
      )}
      {t("retry")}
    </Button>
  );
};
