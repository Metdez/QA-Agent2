"use client";

import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { ResponseBubble } from "@/components/Chat/components/ResponseBubble";
import {
  SourcesPanel,
  type SourcesPanelData,
} from "@/components/Chat/projectChat/SourcesPanel";
import ChatInput from "@/components/ChatInput";
import type { ChatSubmitPayload } from "@/components/ChatInput/QuickActions";
import { DocumentLayoutWrapper } from "@/components/document-preview/document-layout-wrapper";
import {
  DocumentLayoutProvider,
  useDocumentLayoutContext,
} from "@/components/document-preview/document-preview-context";
import { ProjectFileTreeSelector } from "@/components/ProjectFileTreeSelector";
import Spinner from "@/components/spinning_progress_bar";
import { useSidebar } from "@/components/ui/sidebar";
import type { Project } from "@/db";
import { useAnalytics } from "@/hooks/use-analytics";
import { fetchNdjsonStream } from "@/lib/fetchNdjsonStream";
import { formatText } from "@/lib/text-formatter";
import type { CompareStreamEvent } from "@/modules/compare/server/runCompareWorkflow";
import { useProjectDocuments } from "@/modules/DocumentManagement/queries/useProjectDocuments";
import { buildVersionIdMap } from "@/modules/document/buildVersionIdMap";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChatContainer } from "../../components/Chat/components/ChatContainer";
import { ChatHeader } from "../../components/Chat/projectChat";

export { SingleProjectCompareWrapped as SingleProjectCompare };

type LoadingStep = "analyzing" | "synthesis";

interface ChatMessage {
  query: string;
  response: string;
  projectResponses: Record<string, string>;
  sourcesPanelDataView1: SourcesPanelData | null;
  sourcesPanelDataView2: SourcesPanelData | null;
  feedback: "up" | "down" | "neutral";
}

const VIEW1_KEY = "0";
const VIEW2_KEY = "1";

const EMPTY_SOURCES: SourcesPanelData = {
  usedSources: [],
  selectedSources: [],
};

const actionButtonClass =
  "flex items-center space-x-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 transition-colors hover:bg-slate-200 dark:bg-[#363636] dark:text-gray-200 dark:hover:bg-[#404040]";

const SingleProjectCompareWrapped: React.FC<{
  project: Project;
}> = ({ project }) => {
  return (
    <DocumentLayoutProvider orgId={project.orgId} projectId={project.id}>
      <SingleProjectCompare project={project} />
    </DocumentLayoutProvider>
  );
};

const SingleProjectCompare: React.FC<{
  project: Project;
}> = ({ project }) => {
  const t = useTranslations();
  const locale = useLocale();
  const { trackCoreFeatureEvent } = useAnalytics();
  const { data: projectFiles } = useProjectDocuments(project.orgId, project.id);

  const versionIdToPath = buildVersionIdMap(
    projectFiles ?? [],
    (node) => node.item.path,
  );

  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState<LoadingStep | null>(null);
  const [pendingQuery, setPendingQuery] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<{
    view1: string[];
    view2: string[];
  }>({ view1: [], view2: [] });
  const [expandedResponses, setExpandedResponses] = useState<Set<number>>(
    new Set(),
  );
  const [sourcesPanel, setSourcesPanel] = useState<{
    messageIndex: number;
    view: "view1" | "view2";
  } | null>(null);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages]);

  const disabledPathsView1 = selectedFiles.view2
    .map((id) => versionIdToPath.get(id))
    .filter((p): p is string => Boolean(p));
  const disabledPathsView2 = selectedFiles.view1
    .map((id) => versionIdToPath.get(id))
    .filter((p): p is string => Boolean(p));

  const clearChat = useCallback(() => {
    setMessages([]);
    setSelectedFiles({ view1: [], view2: [] });
    setSourcesPanel(null);
    setExpandedResponses(new Set());
    setQuery("");
    setPendingQuery(null);
    setIsLoading(false);
    setLoadingStep(null);
  }, []);

  const scrollToBottom = useCallback(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, []);

  const submitQuery = useCallback(
    async (_payload: ChatSubmitPayload) => {
      if (
        !query.trim() ||
        isLoading ||
        selectedFiles.view1.length === 0 ||
        selectedFiles.view2.length === 0
      )
        return;

      const submittedQuery = query;
      setQuery("");
      setPendingQuery(submittedQuery);
      setIsLoading(true);
      setLoadingStep("analyzing");
      setTimeout(scrollToBottom, 100);

      const conversationHistory = messages.slice(-5).flatMap((m) => [
        { role: "user" as const, content: m.query },
        { role: "assistant" as const, content: m.response },
      ]);

      let project1Response = "";
      let project2Response = "";
      let project1Sources: SourcesPanelData | null = null;
      let project2Sources: SourcesPanelData | null = null;
      let synthesisResponse = "";

      type CompareStreamEventWithError =
        | CompareStreamEvent
        | { type: "error"; message?: string };

      try {
        await fetchNdjsonStream<CompareStreamEventWithError>(
          `/api/orgs/${encodeURIComponent(project.orgId)}/projects/${encodeURIComponent(project.id)}/compare`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              documentVersionIdsView1: selectedFiles.view1,
              documentVersionIdsView2: selectedFiles.view2,
              query: submittedQuery,
              conversationHistory,
            }),
          },
          (event) => {
            if (event.type === "error") {
              throw new Error(event.message ?? "Unknown error");
            }
            if (event.type === "project1") {
              project1Response = event.response ?? "";
              project1Sources = event.sourcesPanelData ?? null;
            }
            if (event.type === "project2") {
              project2Response = event.response ?? "";
              project2Sources = event.sourcesPanelData ?? null;
            }
            if (event.type === "synthesis_start") {
              setLoadingStep("synthesis");
            }
            if (event.type === "synthesis") {
              synthesisResponse = event.response ?? "";
            }
          },
        );

        setMessages((prev) => [
          ...prev,
          {
            query: submittedQuery,
            response: synthesisResponse,
            projectResponses: {
              [VIEW1_KEY]: project1Response,
              [VIEW2_KEY]: project2Response,
            },
            sourcesPanelDataView1: project1Sources,
            sourcesPanelDataView2: project2Sources,
            feedback: "neutral" as const,
          },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            query: submittedQuery,
            response:
              "Error: " + (err instanceof Error ? err.message : String(err)),
            projectResponses: {
              [VIEW1_KEY]: project1Response,
              [VIEW2_KEY]: project2Response,
            },
            sourcesPanelDataView1: project1Sources,
            sourcesPanelDataView2: project2Sources,
            feedback: "neutral" as const,
          },
        ]);
      } finally {
        setIsLoading(false);
        setLoadingStep(null);
        setPendingQuery(null);
      }
    },
    [
      query,
      isLoading,
      messages,
      selectedFiles.view1,
      selectedFiles.view2,
      project,
      locale,
      trackCoreFeatureEvent,
      scrollToBottom,
    ],
  );

  const handleFeedback = (messageIdx: number, type: "up" | "down") => {
    setMessages((prev) =>
      prev.map((msg, idx) => {
        if (idx === messageIdx) {
          const newFeedback = msg.feedback === type ? "neutral" : type;
          return { ...msg, feedback: newFeedback };
        }
        return msg;
      }),
    );
  };

  const toggleProjectResponses = (messageIndex: number) => {
    setExpandedResponses((prev) => {
      const next = new Set(prev);
      if (next.has(messageIndex)) next.delete(messageIndex);
      else next.add(messageIndex);
      return next;
    });
  };

  const handleDownload = (messageIndex: number) => {
    const message = messages[messageIndex];
    const view1Label = project.displayName ?? project.name;
    const view2Label = `${view1Label} (Version 2)`;
    const headers = [
      "Query",
      "Comparative Analysis",
      `${view1Label} Analysis`,
      `${view2Label} Analysis`,
    ];
    const rowData = [
      message.query,
      message.response,
      message.projectResponses[VIEW1_KEY] ?? "",
      message.projectResponses[VIEW2_KEY] ?? "",
    ];
    const csvContent = [
      headers.map((h) => `"${h}"`).join(","),
      rowData
        .map((cell) => `"${(cell ?? "").toString().replace(/"/g, '""')}"`)
        .join(","),
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `comparison_analysis_${messageIndex}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isMobile = useSidebar().isMobile;
  const {
    openMainPanel,
    closeDocumentPreview,
    openSidePanel,
    closeSidePanel,
    closeMainPanel,
    handleDocumentOpen,
  } = useDocumentLayoutContext();

  const openSources = useCallback(
    (messageIdx: number, view: "view1" | "view2") => {
      setSourcesPanel({ messageIndex: messageIdx, view });
      openSidePanel();
    },
    [openSidePanel],
  );

  const closeSources = useCallback(() => {
    openMainPanel();
    closeDocumentPreview();
    closeSidePanel();
    setSourcesPanel(null);
  }, [openMainPanel, closeDocumentPreview, closeSidePanel]);

  return (
    <DocumentLayoutWrapper
      className="min-h-0"
      MainPanel={
        <div className="flex flex-col flex-1 min-h-0">
          <ChatHeader text={t("sidebar.singleProjectCompare")} />
          <ChatContainer>
            <div className="relative flex items-center justify-between rounded-t-lg bg-gray-100 p-4 shadow-xs dark:bg-[#363636]">
              <div className="flex-1 grid grid-cols-2 gap-4">
                <div>
                  <p className="mb-2 font-semibold text-gray-700 dark:text-gray-200">
                    {t("selectDocuments")} (View 1):
                  </p>
                  <ProjectFileTreeSelector
                    orgId={project.orgId}
                    projectId={project.id}
                    onSelectionChange={(files) =>
                      setSelectedFiles((prev) => ({
                        ...prev,
                        view1: files,
                      }))
                    }
                    selectedFiles={selectedFiles.view1}
                    disabledFiles={disabledPathsView1}
                  />
                </div>
                <div>
                  <p className="mb-2 font-semibold text-gray-700 dark:text-gray-200">
                    {t("selectDocuments")} (View 2):
                  </p>
                  <ProjectFileTreeSelector
                    orgId={project.orgId}
                    projectId={project.id}
                    onSelectionChange={(files) =>
                      setSelectedFiles((prev) => ({
                        ...prev,
                        view2: files,
                      }))
                    }
                    selectedFiles={selectedFiles.view2}
                    disabledFiles={disabledPathsView2}
                  />
                </div>
              </div>
            </div>

            <div className="h-full min-h-0 transition-all duration-300">
              <div
                ref={chatContainerRef}
                className="h-[calc(100vh-480px)] overflow-y-auto p-8"
              >
                {messages.map((message, messageIdx) => (
                  <div
                    key={messageIdx}
                    className="mb-8 border-b pb-4 dark:border-[#404040]"
                  >
                    <div className="mb-4">
                      <div className="flex justify-end">
                        <div className="max-w-[80%] rounded-lg bg-[#0076BA] px-4 py-2 text-white">
                          {message.query}
                        </div>
                      </div>
                    </div>

                    {message.response && (
                      <div>
                        <ResponseBubble
                          content={formatText(message.response)}
                          isSelected={sourcesPanel?.messageIndex === messageIdx}
                        />
                        <div className="mt-2 ml-2 flex flex-wrap gap-2">
                          <button
                            onClick={() => handleDownload(messageIdx)}
                            className={actionButtonClass}
                          >
                            <span>{t("exportResponse")}</span>
                          </button>
                          {Object.keys(message.projectResponses).length > 0 && (
                            <button
                              onClick={() => toggleProjectResponses(messageIdx)}
                              className={actionButtonClass}
                            >
                              <span>
                                {expandedResponses.has(messageIdx)
                                  ? t("hideDetails")
                                  : t("showDetails")}
                              </span>
                            </button>
                          )}
                          <button
                            onClick={() => handleFeedback(messageIdx, "up")}
                            className={
                              message.feedback === "up"
                                ? "flex items-center space-x-1 rounded-full px-3 py-1 text-xs bg-green-200 text-green-800"
                                : actionButtonClass
                            }
                          >
                            ↑
                          </button>
                          <button
                            onClick={() => handleFeedback(messageIdx, "down")}
                            className={
                              message.feedback === "down"
                                ? "flex items-center space-x-1 rounded-full px-3 py-1 text-xs bg-red-200 text-red-800"
                                : actionButtonClass
                            }
                          >
                            ↓
                          </button>
                        </div>
                        {Object.keys(message.projectResponses).length > 0 && (
                          <ProjectResponsesPanel
                            projectResponses={message.projectResponses}
                            projectName={project.displayName ?? project.name}
                            expanded={expandedResponses.has(messageIdx)}
                            hasSourcesView1={!!message.sourcesPanelDataView1}
                            hasSourcesView2={!!message.sourcesPanelDataView2}
                            onViewSourcesView1={() =>
                              openSources(messageIdx, "view1")
                            }
                            onViewSourcesView2={() =>
                              openSources(messageIdx, "view2")
                            }
                          />
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && pendingQuery && (
                  <div className="mb-8 border-b pb-4 dark:border-[#404040]">
                    <div className="mb-4">
                      <div className="flex justify-end">
                        <div className="max-w-[80%] rounded-lg bg-[#0076BA] px-4 py-2 text-white">
                          {pendingQuery}
                        </div>
                      </div>
                    </div>
                    {loadingStep && (
                      <div className="flex items-center space-x-2">
                        <Spinner size={20} />
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                          {loadingStep === "analyzing"
                            ? t("searchingDocument") +
                              " " +
                              t("forRelevantInfo") +
                              "…"
                            : t("generatingComparison")}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <ChatInput
              query={query}
              setQuery={setQuery}
              submitQuery={submitQuery}
              isLoading={isLoading}
              isDisabled={
                selectedFiles.view1.length === 0 ||
                selectedFiles.view2.length === 0
              }
              clearChat={clearChat}
              disabledMessage={t("selectFilesToAnalyze")}
            />
          </ChatContainer>
        </div>
      }
      SidePanel={
        sourcesPanel !== null && messages[sourcesPanel.messageIndex] ? (
          <SourcesSidePanel
            message={messages[sourcesPanel.messageIndex]}
            view={sourcesPanel.view}
            onClose={closeSources}
            onDocumentOpen={handleDocumentOpen}
            isMobile={isMobile}
            closeMainPanel={closeMainPanel}
            closeSidePanel={closeSidePanel}
            openSidePanel={openSidePanel}
          />
        ) : null
      }
    />
  );
};

function getSourcesForView(
  msg: ChatMessage,
  view: "view1" | "view2",
): SourcesPanelData {
  const data =
    view === "view1" ? msg.sourcesPanelDataView1 : msg.sourcesPanelDataView2;
  return data ?? EMPTY_SOURCES;
}

const DetailedResponseCard: React.FC<{
  title: string;
  content: string;
  hasSources: boolean;
  onViewSources: () => void;
}> = ({ title, content, hasSources, onViewSources }) => {
  const t = useTranslations();
  return (
    <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
      <h4 className="mb-2 font-medium text-blue-600 dark:text-blue-400">
        {title}
      </h4>
      <div className="prose prose-sm dark:prose-invert max-w-none">
        <div dangerouslySetInnerHTML={{ __html: formatText(content) }} />
      </div>
      {hasSources && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onViewSources}
            className={actionButtonClass}
          >
            <span>{t("viewSources")}</span>
          </button>
        </div>
      )}
    </div>
  );
};

const ProjectResponsesPanel: React.FC<{
  projectResponses: Record<string, string>;
  projectName: string;
  expanded: boolean;
  hasSourcesView1: boolean;
  hasSourcesView2: boolean;
  onViewSourcesView1: () => void;
  onViewSourcesView2: () => void;
}> = ({
  projectResponses,
  projectName,
  expanded,
  hasSourcesView1,
  hasSourcesView2,
  onViewSourcesView1,
  onViewSourcesView2,
}) => {
  const t = useTranslations();
  if (!expanded) return null;
  const view1Label = projectName;
  const view2Label = `${projectName} (Version 2)`;
  return (
    <div className="mt-4 space-y-4 border-t pt-4 dark:border-slate-700">
      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">
        {t("individualProjectAnalysis")}
      </h3>
      <div className="space-y-4">
        <DetailedResponseCard
          title={view1Label}
          content={projectResponses[VIEW1_KEY] ?? "No analysis available"}
          hasSources={hasSourcesView1}
          onViewSources={onViewSourcesView1}
        />
        <DetailedResponseCard
          title={view2Label}
          content={projectResponses[VIEW2_KEY] ?? "No analysis available"}
          hasSources={hasSourcesView2}
          onViewSources={onViewSourcesView2}
        />
      </div>
    </div>
  );
};

const SourcesSidePanel: React.FC<{
  message: ChatMessage;
  view: "view1" | "view2";
  onClose: () => void;
  onDocumentOpen: (params: {
    documentId: string;
    versionId: string;
    fileName: string;
    initialPages?: number | number[];
  }) => Promise<void>;
  isMobile: boolean | "indeterminate";
  closeMainPanel: () => void;
  closeSidePanel: () => void;
  openSidePanel: () => void;
}> = ({
  message,
  view,
  onClose,
  onDocumentOpen,
  isMobile,
  closeMainPanel,
  closeSidePanel,
  openSidePanel,
}) => {
  const data = getSourcesForView(message, view);
  return (
    <div key={`sources-${view}`} className="flex min-h-0 flex-1 flex-col gap-2">
      <SourcesPanel
        onClose={onClose}
        data={data}
        onDocumentClick={async (ctx) => {
          closeMainPanel();
          if (typeof isMobile !== "boolean" || isMobile) closeSidePanel();
          else openSidePanel();
          await onDocumentOpen({
            documentId: ctx.documentId,
            versionId: ctx.versionId,
            fileName: ctx.fileName,
            initialPages: ctx.pages,
          });
        }}
      />
    </div>
  );
};
