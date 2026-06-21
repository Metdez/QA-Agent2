"use client";

import { DocumentLayoutWrapper } from "@/components/document-preview/document-layout-wrapper";
import { DocumentLayoutProvider } from "@/components/document-preview/document-preview-context";
import SearchInput from "@/components/shared/search-input";
import { SectionHeader } from "@/components/shared/section-header";
import { Table, TableBody } from "@/components/ui/table";
import type { Organization, Project } from "@/db/schema";
import { useAnalytics } from "@/hooks/use-analytics";
import { useProjectDocuments } from "@/modules/DocumentManagement/queries/useProjectDocuments";
import { useProjectUploads } from "@/modules/DocumentManagement/UploadsContext";
import { useDocumentFilters } from "@/modules/DocumentManagement/useDocumentFilters";
import { FileUp, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { SourceKind } from "../document/DocumentTree/types";
import { findFolderContents } from "../document/findFolderContents";
import { NewFileDropdown } from "./AddNewDropdown";
import BreadcrumbNav from "./BreadcrumbNav";
import { ConnectYourFilesModal } from "./ConnectYourFiles";
import type { UserSessions } from "./ConnectYourFiles/types";
import { DocumentDropzone } from "./DocumentDropzone";
import { FolderContentsView } from "./FolderContentsView";
import { SourceFilter, type ProjectIntegrations } from "./SourceFilter";
import { StatusFilter } from "./StatusFilter";

export { DocumentManager };

const getRootUrl = (org: string, project: string) =>
  `/${org}/${project}/DocumentManagement`;

type DocumentManagerProps = {
  org: Organization;
  project: Pick<Project, "id" | "name">;
  currentPath: string[];
  developerMode?: boolean;
  userSessions?: UserSessions;
  projectIntegrations?: ProjectIntegrations;
};

const BaseDocumentManager = ({
  org,
  project,
  currentPath,
  developerMode,
  userSessions = {},
  projectIntegrations = {},
}: DocumentManagerProps) => {
  const projectId = project.id;
  const t = useTranslations("fileManager");
  const { trackCoreFeatureEvent } = useAnalytics();
  const { enqueueFiles } = useProjectUploads(org.id, projectId, currentPath);
  const { status, setStatus, source, setSource, search, setSearch, query } =
    useDocumentFilters();
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const rootUrl = getRootUrl(org.id, projectId);

  const trackLocalUploadIntent = useCallback(
    (
      files: File[],
      uploadType: "file_picker" | "folder_picker" | "dropzone",
    ) => {
      trackCoreFeatureEvent("project_documents_uploaded", {
        org: org.name,
        project: project.name,
        files_count: files.length,
        type: uploadType,
      });
    },
    [org.name, project.name, trackCoreFeatureEvent],
  );

  const enqueueFilesFromPicker = useCallback(
    (
      files: File[],
      uploadType: "file_picker" | "folder_picker" | "dropzone",
    ) => {
      trackLocalUploadIntent(files, uploadType);
      enqueueFiles(files);
    },
    [enqueueFiles, trackLocalUploadIntent],
  );

  const effectiveSource = useMemo(() => {
    if (source === SourceKind.AUTODESK && !projectIntegrations.autodesk)
      return undefined;
    if (source === SourceKind.MICROSOFT && !projectIntegrations.microsoft)
      return undefined;
    return source;
  }, [source, projectIntegrations.autodesk, projectIntegrations.microsoft]);

  const { data: files, isLoading } = useProjectDocuments(org.id, projectId, {
    status,
    query,
    source: effectiveSource,
  });

  const pageCurrentPath = [rootUrl, ...currentPath].join("/");

  const currentFolder = findFolderContents(files ?? [], currentPath.join("/"));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 px-6">
      <div className="flex min-h-[140px] items-center justify-between gap-4">
        <SectionHeader
          title={t("title")}
          subtitle={t("subtitle")}
          className="min-w-0 shrink"
        />
        <div className="flex shrink-0 flex-nowrap items-center gap-2">
          <SearchInput
            className="w-64"
            searchTerm={search}
            setSearchTerm={setSearch}
            placeholder={t("searchPlaceholder")}
          />
          <ConnectYourFilesModal
            key={connectModalOpen ? "open" : "closed"}
            open={connectModalOpen}
            onOpenChange={setConnectModalOpen}
            org={org}
            project={project}
            userSessions={userSessions}
          />
          <SourceFilter
            source={source}
            setSource={setSource}
            projectIntegrations={projectIntegrations}
          />
          <StatusFilter status={status} setStatus={setStatus} />
          <NewFileDropdown
            orgId={org.id}
            projectId={projectId}
            path={currentPath}
            onFilesChosen={(pickedFiles) =>
              enqueueFilesFromPicker(pickedFiles, "file_picker")
            }
            onFolderChosen={(pickedFiles) =>
              enqueueFilesFromPicker(pickedFiles, "folder_picker")
            }
            onConnectYourFilesClick={() => setConnectModalOpen(true)}
          />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <BreadcrumbNav
          currentPath={currentPath}
          rootUrl={rootUrl}
          className="shrink-0"
        />
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {isLoading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : currentFolder.length > 0 ? (
            <Table>
              <TableBody>
                <FolderContentsView
                  documents={currentFolder}
                  currentPath={pageCurrentPath}
                  org={org}
                  project={project}
                  developerMode={developerMode}
                />
              </TableBody>
            </Table>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <FileUp className="text-muted-foreground size-5" />
              <p className="text-muted-foreground max-w-md">
                {t("emptyStateMessage")}
              </p>
            </div>
          )}
        </div>
        <DocumentDropzone
          onFilesSelected={(pickedFiles) =>
            enqueueFilesFromPicker(pickedFiles, "dropzone")
          }
          className="hidden min-h-14 shrink-0 sm:block"
        />
      </div>
    </div>
  );
};

const DocumentManager = (props: DocumentManagerProps) => {
  const { org, project } = props;
  return (
    <DocumentLayoutProvider orgId={org.id} projectId={project.id}>
      <DocumentLayoutWrapper
        className="min-h-0"
        MainPanel={<BaseDocumentManager {...props} />}
      />
    </DocumentLayoutProvider>
  );
};
