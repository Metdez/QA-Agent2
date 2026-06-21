"use client";

import {
  createSessionStream,
  getSession,
  improveMessagePrompt,
  postMessageStream,
  updateMessage,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/chats/api";
import ChatInput from "@/components/ChatInput";
import type {
  ChatDesiredOutput,
  ChatSubmitPayload,
} from "@/components/ChatInput/QuickActions";
import { DocumentLayoutWrapper } from "@/components/document-preview/document-layout-wrapper";
import {
  DocumentLayoutProvider,
  useDocumentLayoutContext,
} from "@/components/document-preview/document-preview-context";
import { ProjectFileTreeSelector } from "@/components/ProjectFileTreeSelector";
import Spinner from "@/components/spinning_progress_bar";
import { useSidebar } from "@/components/ui/sidebar";
import type { Organization, Project } from "@/db";
import { useAnalytics } from "@/hooks/use-analytics";
import { DEFAULT_CHAT_AI_MODEL } from "@/lib/chatAiModel";
import { buildProjectUrl } from "@/lib/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChatContainer } from "../components/ChatContainer";
import { ChatHeader } from "../components/ChatHeader";
import { MessageList } from "../components/MessageList";
import { SourcesPanelWithContexts } from "./SourcesPanelWithContexts";
import { ChatMessage, ChatSession } from "./types";

export { ProjectChat };

const ProjectChat: React.FC<{
  project: Project;
  organization: Organization;
}> = ({ project, organization }) => {
  const { chatId } = useParams();

  if (Array.isArray(chatId)) {
    throw new Error("chatId is an array");
  }

  return (
    <DocumentLayoutProvider orgId={project.orgId} projectId={project.id}>
      {chatId ? (
        <SessionWithChatId
          chatId={chatId}
          organization={organization}
          project={project}
        />
      ) : (
        <NewProjectChat organization={organization} project={project} />
      )}
    </DocumentLayoutProvider>
  );
};

const SessionWithChatId: React.FC<{
  chatId: string;
  organization: Organization;
  project: Project;
}> = ({ chatId, organization, project }) => {
  const { data: session, isLoading } = useQuery({
    queryKey: ["chatSession", project.orgId, project.id, chatId],
    queryFn: () => getSession(project.orgId, project.id, chatId),
    retry: false,
  });

  if (isLoading) return <Spinner className="flex-1" />;
  return (
    <BaseProjectChat
      key={chatId}
      organization={organization}
      project={project}
      session={session}
    />
  );
};

const NewProjectChat: React.FC<{
  organization: Organization;
  project: Project;
}> = ({ organization, project }) => {
  return (
    <BaseProjectChat key="new" project={project} organization={organization} />
  );
};

const BaseProjectChat: React.FC<{
  session?: Partial<ChatSession>;
  organization: Organization;
  project: Project;
}> = ({ session, project, organization }) => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { projectChatMessages = [], id: chatId } = session ?? {};
  const { trackCoreFeatureEvent } = useAnalytics();

  const lastMessage = projectChatMessages[projectChatMessages.length - 1];

  // For project-index sessions we don't persist per-file selections, so we
  // restore from messageDocumentVersions only for non-index messages.
  const [selectedFiles, setSelectedFiles] = useState<string[]>(
    () =>
      lastMessage?.messageDocumentVersions.map(
        (mdv) => mdv.documentVersionId,
      ) ?? [],
  );

  // Start as "all selected" when the project index is enabled and either this
  // is a new session or the previous message used the project index.
  const [isAllFilesSelected, setIsAllFilesSelected] = useState(
    () =>
      project.projectIndexEnabled &&
      (!lastMessage || lastMessage.usedProjectIndex),
  );

  const [isLoading, setIsLoading] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | undefined>();
  const [pendingResponse, setPendingResponse] = useState<string>("");
  const [query, setQuery] = useState("");

  // Track project chat session started
  useEffect(() => {
    trackCoreFeatureEvent("project_chat_session_started", {
      org: organization.name,
      project: project.name,
      session_id: chatId || undefined,
      feature_area: "project_chat",
    });
  }, [trackCoreFeatureEvent, organization.name, project.name, chatId]);

  const [contextExplorerOpenMessage, setContextExplorerOpenMessage] =
    useState<ChatMessage>();

  const [focusSourceIndex, setFocusSourceIndex] = useState<number | undefined>(
    undefined,
  );

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [projectChatMessages, isLoading, pendingMessage, pendingResponse]);

  // Download functionality
  const handleDownload = (messageIndex: number) => {
    const message = projectChatMessages[messageIndex];

    const headers = ["Query", "Response"];

    const rowData = [message.query, message.response];

    const csvContent = [
      headers.map((h) => `"${h}"`).join(","),
      rowData
        .map((cell) => `"${(cell || "").toString().replace(/"/g, '""')}"`)
        .join(","),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `chat_response_${messageIndex}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    trackCoreFeatureEvent("project_chat_query_downloaded", {
      org: organization.name,
      project: project.name,
      query: message.query,
      response: message.response,
    });
  };

  // Add this helper function for scrolling
  const scrollToBottom = () => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  };

  const useProjectIndex = project.projectIndexEnabled && isAllFilesSelected;

  // Main submit query function
  async function submitQuery({
    message: messageToSend,
    desiredOutput,
  }: ChatSubmitPayload) {
    const currentQuery = messageToSend.trim();
    if (!currentQuery || isLoading) return;

    const queryStartTime = Date.now();
    setQuery("");
    if (chatInputRef.current) {
      chatInputRef.current.blur();
    }

    const documentSelectionPayload = useProjectIndex
      ? { useProjectIndex: true as const }
      : { documentVersionIds: selectedFiles };

    setIsLoading(true);
    setPendingMessage(currentQuery);
    setPendingResponse("");
    setTimeout(scrollToBottom, 100);

    try {
      let newSession: ChatSession;

      if (chatId) {
        const streamedSession = await postMessageStream(
          project.orgId,
          project.id,
          chatId,
          {
            query: currentQuery,
            desiredOutput,
            ...documentSelectionPayload,
          },
          {
            onToken: (token) => {
              setPendingResponse((prev) => prev + token);
            },
          },
        );
        queryClient.setQueryData(
          ["chatSession", project.orgId, project.id, chatId],
          streamedSession,
        );
        newSession = streamedSession;
      } else {
        const streamedSession = await createSessionStream(
          project.orgId,
          project.id,
          {
            query: currentQuery,
            desiredOutput,
            ...documentSelectionPayload,
          },
          {
            onToken: (token) => {
              setPendingResponse((prev) => prev + token);
            },
          },
        );
        queryClient.setQueryData(
          ["chatSession", project.orgId, project.id, streamedSession.id],
          streamedSession,
        );
        router.push(
          buildProjectUrl({
            orgId: project.orgId,
            projectId: project.id,
            path: `/ProjectChat/${streamedSession.id}`,
          }),
        );
        newSession = streamedSession;
      }

      // Track the successful project chat query
      const responseTime = Date.now() - queryStartTime;
      trackCoreFeatureEvent("project_chat_query_submitted", {
        org: organization.name,
        project: project.name,
        model: DEFAULT_CHAT_AI_MODEL.toString(),
        agentic_chat: true,
        query: currentQuery,
        files_count: selectedFiles.length,
        response_time_ms: responseTime,
        session_id: newSession.id,
        feature_area: "project_chat",
      });
    } catch (error) {
      console.error("Query error", { err: error });
      alert(
        `Error: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    } finally {
      setIsLoading(false);
      setPendingMessage(undefined);
      setPendingResponse("");
    }
  }

  const refinePrompt = useCallback(
    async (currentQuery: string, desiredOutput: ChatDesiredOutput) => {
      const conversationHistory = projectChatMessages
        .slice(-5)
        .flatMap((msg) => [
          { role: "user" as const, content: msg.query },
          { role: "assistant" as const, content: msg.response },
        ]);

      const queryStartTime = Date.now();
      const { response } = await improveMessagePrompt(
        project.orgId,
        project.id,
        { query: currentQuery, conversationHistory, desiredOutput },
      );

      const responseTime = Date.now() - queryStartTime;
      trackCoreFeatureEvent("project_chat_query_improved", {
        org: organization.name,
        project: project.name,
        query: currentQuery,
        improved_query: response,
        response_time_ms: responseTime,
      });

      return response;
    },
    [
      organization.name,
      project.orgId,
      project.id,
      projectChatMessages,
      trackCoreFeatureEvent,
      project.name,
    ],
  );

  const handleFeedback = async (
    messageId: string,
    type: "POSITIVE" | "NEGATIVE",
  ) => {
    if (!chatId) throw new Error();
    const message = projectChatMessages.find((msg) => msg.id === messageId);
    if (!message) throw new Error("Message not found");
    await updateMessage(project.orgId, project.id, chatId, messageId, {
      feedback: type,
    });
    queryClient.invalidateQueries({
      queryKey: ["chatSession", project.orgId, project.id, chatId],
    });

    trackCoreFeatureEvent("project_chat_query_ai_feedback", {
      org: organization.name,
      project: project.name,
      type,
      query: message.query,
      response: message.response,
    });
  };

  const {
    isMobile,
    open: isAppSidebarOpen,
    setOpen: setAppSidebarOpen,
  } = useSidebar();
  const [autoCollapsedSidebar, setAutoCollapsedSidebar] = useState(false);

  const {
    openMainPanel,
    closeDocumentPreview,
    openSidePanel,
    closeSidePanel,
    closeMainPanel,
    handleDocumentOpen,
  } = useDocumentLayoutContext();

  return (
    <DocumentLayoutWrapper
      className="min-h-0"
      MainPanel={
        <div className="flex flex-col flex-[1_0_0] min-h-0">
          <ChatHeader text={t("sidebar.projectChat")} />

          <ChatContainer>
            {/* File Selection Panel */}
            <ProjectFileTreeSelector
              orgId={project.orgId}
              projectId={project.id}
              onSelectionChange={setSelectedFiles}
              selectedFiles={selectedFiles}
              supportsAllSelectedMode={project.projectIndexEnabled}
              onIsAllSelectedChange={setIsAllFilesSelected}
              isAllSelected={isAllFilesSelected}
            />

            {/* Chat Messages Container */}
            <MessageList
              ref={chatContainerRef}
              messages={projectChatMessages}
              pendingMessage={pendingMessage}
              pendingResponse={pendingResponse}
              contextExplorerOpenMessage={contextExplorerOpenMessage}
              onDownload={handleDownload}
              onToggleSources={(message) => {
                const nextMessage =
                  contextExplorerOpenMessage === message ? undefined : message;
                setContextExplorerOpenMessage(nextMessage);
                if (isMobile) closeMainPanel();
                if (nextMessage) {
                  if (!isMobile && isAppSidebarOpen) {
                    setAppSidebarOpen(false);
                    setAutoCollapsedSidebar(true);
                  }
                  openSidePanel();
                } else {
                  closeSidePanel();
                  if (autoCollapsedSidebar) {
                    setAppSidebarOpen(true);
                    setAutoCollapsedSidebar(false);
                  }
                }
              }}
              onFeedback={handleFeedback}
              onCitationNavigate={(message, index) => {
                setContextExplorerOpenMessage(message);
                closeDocumentPreview();
                if (!isMobile && isAppSidebarOpen) {
                  setAppSidebarOpen(false);
                  setAutoCollapsedSidebar(true);
                }
                openSidePanel();
                if (isMobile) closeMainPanel();
                setTimeout(() => setFocusSourceIndex(index), 30);
              }}
              isLoading={isLoading}
            />

            <ChatInput
              query={query}
              setQuery={setQuery}
              submitQuery={submitQuery}
              onImprovePrompt={refinePrompt}
              isLoading={isLoading}
              disabledMessage={
                useProjectIndex ? undefined : t("selectFilesToAnalyze")
              }
            />
          </ChatContainer>
          <div className="mt-5 flex items-center justify-center gap-1 text-xs text-disclaimer">
            <p>{t("enlayeIsAI")}</p>
            {projectChatMessages.length > 0 && (
              <a
                href="mailto:support@enlaye.com?subject=Feedback"
                className="text-disclaimer underline underline-offset-2 transition-opacity hover:opacity-80"
              >
                {t("giveFeedback")}
              </a>
            )}
          </div>
        </div>
      }
      SidePanel={
        contextExplorerOpenMessage &&
        chatId && (
          <SourcesPanelWithContexts
            orgId={project.orgId}
            projectId={project.id}
            chatId={chatId}
            messageId={contextExplorerOpenMessage.id}
            onClose={() => {
              openMainPanel();
              closeDocumentPreview();
              closeSidePanel();
              setContextExplorerOpenMessage(undefined);
              setFocusSourceIndex(undefined);
              if (autoCollapsedSidebar) {
                setAppSidebarOpen(true);
                setAutoCollapsedSidebar(false);
              }
            }}
            focusSourceIndex={focusSourceIndex}
            onDocumentClick={async (ctx) => {
              closeMainPanel();
              if (isMobile) closeSidePanel();
              else openSidePanel();

              await handleDocumentOpen({
                documentId: ctx.documentId,
                versionId: ctx.versionId,
                fileName: ctx.fileName,
                initialPages: ctx.pages,
                provenance: ctx.provenance,
              });
            }}
          />
        )
      }
    />
  );
};
