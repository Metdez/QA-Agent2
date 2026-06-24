"use client";

import ChatInput from "@/components/ChatInput";
import type { ChatSubmitPayload } from "@/components/ChatInput/QuickActions";
import { useAnalytics } from "@/hooks/use-analytics";
import { useBackend } from "@/lib/api/backend/client";
import { handleErrors } from "@/lib/api/backend/shared";
import type { Message } from "@/modules/chat/queryRag";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ChatContainer } from "../components/ChatContainer";
import { ChatHeader } from "../projectChat";
import { MessageList } from "./MessageList";
import { ProjectSelectionArea } from "./ProjectSelectionArea";
import { ChatMessage, Project } from "./types";

const PROJECT_ORDER: Record<Project, number> = {
  A86: 1,
  Cairo: 2,
  "City Rail Link": 3,
  Copenhaguen: 4,
  Flamanville: 5,
  ITER: 7,
  "Lee Tunnel": 8,
  Lusail: 9,
  "Metro Rennes": 10,
  ORB: 11,
  Panama: 12,
  "Thames Tideway": 13,
  HRBT: 14,
};

const ALL_PROJECTS = Object.keys(PROJECT_ORDER) as Project[];

const DEFAULT_PROJECTS: Project[] = ["ORB"];

// Organization to projects mapping
const ORG_PROJECTS: Record<string, Project[]> = {
  "Enlaye Master": ALL_PROJECTS, // All projects for Enlaye
  "Enlaye Demo": ["ORB", "A86", "Lee Tunnel"],
  "Kajima Demo": ["ORB", "A86", "Lee Tunnel"],
  "Janin Atlas Inc": ALL_PROJECTS,
  "Enlaye-Master": ALL_PROJECTS,
  // Add more organizations as needed
};

// Storage functions
const STORAGE_NAMESPACE = "REX_Assistant_";

const getStorageItem = (key: string): ChatMessage[] | null => {
  if (typeof window === "undefined") return null;
  const item = localStorage.getItem(STORAGE_NAMESPACE + key);
  return item ? JSON.parse(item) : null;
};

const setStorageItem = (key: string, value: ChatMessage[]) => {
  localStorage.setItem(STORAGE_NAMESPACE + key, JSON.stringify(value));
};

const removeStorageItem = (key: string) => {
  localStorage.removeItem(STORAGE_NAMESPACE + key);
};

export default function Chat({ org: selectedOrg }: { org: string }) {
  const [isLoading, setIsLoading] = useState(false);
  const t = useTranslations();
  const backend = useBackend();
  const { trackCoreFeatureEvent } = useAnalytics();
  // Get available projects based on selected organization
  const availableProjects = useMemo(() => {
    return ORG_PROJECTS[selectedOrg] || DEFAULT_PROJECTS;
  }, [selectedOrg]);

  // Initialize with first available project or empty if none available
  const [selectedProjects, setSelectedProjects] = useState<Project[]>(() => [
    availableProjects[0],
  ]);

  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    return getStorageItem("chatMessages") || [];
  });
  const [selectedContextInfo, setSelectedContextInfo] = useState<{
    messageIndex: number;
    project?: string;
  } | null>(null);

  // Select all projects functionality
  const selectAllProjects = () => {
    setSelectedProjects(availableProjects);
  };

  // Clear chat functionality
  const clearChat = () => {
    setMessages([]);
    setSelectedContextInfo(null);
    removeStorageItem("chatMessages");
    setQuery("");
    // Reset to first available project for current org
    setSelectedProjects(
      availableProjects.length > 0 ? [availableProjects[0]] : [],
    );
  };

  // Helper function for CSV download
  const downloadCSV = (
    headers: string[],
    rowData: string[],
    filename: string,
  ) => {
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
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download functionality for both single project and comparison
  const handleDownload = (messageIndex: number, project?: string) => {
    const message = messages[messageIndex];

    if (project) {
      // Single project download
      const projectData = message.responses[project];
      const headers = [
        "Project",
        "Query",
        "Response",
        ...projectData.context.map((_, i) => `Source ${i + 1}`),
      ];
      const rowData = [
        project,
        message.query,
        projectData.response,
        ...projectData.context.map(
          (ctx) =>
            `${ctx.database || ""} | ${ctx.source || ""} | ${ctx.section || ""} | Pages: ${ctx.pages?.join(", ") || ""} | ${ctx.clause}`,
        ),
      ];

      downloadCSV(headers, rowData, `${project}_response_${messageIndex}.csv`);
    } else if (message.comparison) {
      // Comparison download
      const headers = ["Projects", "Query", "Comparison Analysis"];
      const rowData = [
        message.comparison.projects.join(", "),
        message.query,
        message.comparison.response,
      ];

      downloadCSV(headers, rowData, `comparison_analysis_${messageIndex}.csv`);
    }
  };

  // Function to handle the comparison API call
  const handleComparison = async (
    messageIndex: number,
    analyses: string,
    query: string,
  ) => {
    try {
      // Set loading state to true
      setMessages((prev) =>
        prev.map((msg, idx) =>
          idx === messageIndex
            ? {
                ...msg,
                comparison: {
                  ...msg.comparison!,
                  isLoading: true,
                },
              }
            : msg,
        ),
      );

      // await response from model
      const response = await handleErrors(
        backend.client.POST("/legacy/janin-rex-rag-compare", {
          body: {
            messages: [{ role: "user", content: query }],
            body: analyses,
          },
        }),
      );

      setMessages((prev) =>
        prev.map((msg, idx) =>
          idx === messageIndex
            ? {
                ...msg,
                comparison: {
                  response: response.body,
                  projects: Object.keys(msg.responses),
                  context: [],
                  isLoading: false,
                },
              }
            : msg,
        ),
      );
    } catch (error) {
      console.error("Comparison error", { err: error });
    }
  };

  // Main submit query function
  const submitQuery = async (_payload: ChatSubmitPayload) => {
    if (!query.trim() || isLoading || selectedProjects.length === 0) return;
    setIsLoading(true);

    const messageIndex = messages.length;
    const newMessage: ChatMessage = {
      query,
      responses: Object.fromEntries(
        selectedProjects.map((p) => [
          p,
          { response: "", context: [], isLoading: true },
        ]),
      ),
      // comparison: null
      comparison:
        selectedProjects.length > 1
          ? { response: "", projects: [], isLoading: true }
          : null,
    };

    setMessages((prev) => [...prev, newMessage]);

    const sortedProjects = [...selectedProjects].sort(
      (a, b) => PROJECT_ORDER[a] - PROJECT_ORDER[b],
    );
    const projectResponses: Record<string, string> = {};

    // Process each project with chat history
    for (const project of sortedProjects) {
      try {
        // Create project-specific chat history
        const projectHistory: Message[] = messages.flatMap((msg) => {
          const projectResponse = msg.responses[project];
          if (!projectResponse?.response) return [];

          return [
            { role: "user", content: msg.query },
            { role: "assistant", content: projectResponse.response },
          ];
        });

        const fullHistory: Message[] = [
          ...projectHistory,
          { role: "user", content: query },
        ];

        const response = await handleErrors(
          backend.client.POST("/legacy/janin-rex-rag", {
            body: {
              messages: fullHistory,
              checkbox_info: `${PROJECT_ORDER[project]}. ${project}`,
            },
          }),
        );

        projectResponses[project] = response.body;

        setMessages((prev) =>
          prev.map((msg, idx) =>
            idx === messageIndex
              ? {
                  ...msg,
                  responses: {
                    ...msg.responses,
                    [project]: {
                      response: response.body,
                      context: response.retrieved_context || [],
                      isLoading: false,
                    },
                  },
                }
              : msg,
          ),
        );
      } catch (error) {
        console.error("Error processing project", { err: error, project });
        setMessages((prev) =>
          prev.map((msg, idx) =>
            idx === messageIndex
              ? {
                  ...msg,
                  responses: {
                    ...msg.responses,
                    [project]: {
                      response: "Error processing response",
                      context: [],
                      isLoading: false,
                    },
                  },
                }
              : msg,
          ),
        );
      }
    }

    // After all projects are processed, handle comparison if needed
    if (selectedProjects.length > 1) {
      const analyses = Object.entries(projectResponses)
        .map(([project, response]) => `${project}:\n${response}`)
        .join("\n\n");

      await handleComparison(messageIndex, analyses, query);
    }

    // Track REX analysis completion
    trackCoreFeatureEvent("rex_analysis_completed", {
      org: selectedOrg,
      projects_count: selectedProjects.length,
      query_length: query.length,
      projects_analyzed: selectedProjects.join(", "),
      feature_area: "rex_assistant",
      has_comparison: selectedProjects.length > 1,
    });

    setStorageItem("chatMessages", messages);
    setIsLoading(false);
    setQuery("");
  };

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col p-4">
      <ChatHeader text={t("sidebar.pastProjectsSearch")} />

      <ChatContainer>
        <ProjectSelectionArea
          availableProjects={availableProjects}
          selectedProjects={selectedProjects}
          setSelectedProjects={setSelectedProjects}
          selectAllProjects={selectAllProjects}
        />

        <div
          className={`min-h-0 flex-1 transition-all duration-300 ${
            selectedContextInfo ? "mr-96" : ""
          }`}
        >
          <MessageList
            messages={messages}
            PROJECT_ORDER={PROJECT_ORDER}
            onDownload={handleDownload}
            setSelectedContextInfo={setSelectedContextInfo}
          />
        </div>

        {/* Context Panel */}
        {selectedContextInfo && (
          <div className="fixed top-[180px] right-4 bottom-[100px] w-96 overflow-y-auto rounded-xl border bg-white p-4 shadow-lg dark:border-[#404040] dark:bg-[#2d2d2d]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold dark:text-gray-200">
                {t("usedSources")}{" "}
              </h3>
              <button
                onClick={() => setSelectedContextInfo(null)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
              >
                <svg
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            {selectedContextInfo.project
              ? messages[selectedContextInfo.messageIndex].responses[
                  selectedContextInfo.project
                ].context.map((context, index) => (
                  <div
                    key={index}
                    className="mb-4 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-[#404040] dark:bg-[#363636]"
                  >
                    <div className="mb-1 text-sm text-gray-500 dark:text-gray-400">
                      Source {index + 1}
                    </div>
                    {context.database && (
                      <div className="text-xs text-gray-500 dark:text-gray-500">
                        Database: {context.database}
                      </div>
                    )}
                    {context.source && (
                      <div className="text-xs text-gray-500 dark:text-gray-500">
                        Source: {context.source}
                      </div>
                    )}
                    {context.section && (
                      <div className="text-xs text-gray-500 dark:text-gray-500">
                        Section: {context.section}
                      </div>
                    )}
                    {context.pages && context.pages.length > 0 && (
                      <div className="text-xs text-gray-500 dark:text-gray-500">
                        Page(s): {context.pages.join(", ")}
                      </div>
                    )}
                    <div className="mt-1 text-gray-700 dark:text-gray-300">
                      {context.clause}
                    </div>
                  </div>
                ))
              : null}
          </div>
        )}

        {/* Input Area */}
        <ChatInput
          query={query}
          setQuery={setQuery}
          submitQuery={submitQuery}
          isLoading={isLoading}
          isDisabled={isLoading || selectedProjects.length === 0}
          clearChat={clearChat}
        />
      </ChatContainer>
    </div>
  );
}
