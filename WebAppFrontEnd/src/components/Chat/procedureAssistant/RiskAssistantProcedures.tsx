"use client";

import ChatInput from "@/components/ChatInput";
import type { ChatSubmitPayload } from "@/components/ChatInput/QuickActions";
import Spinner from "@/components/spinning_progress_bar"; // Adjust the import path based on your file structure
import { useAnalytics } from "@/hooks/use-analytics";
import { useBackend } from "@/lib/api/backend/client";
import { handleErrors } from "@/lib/api/backend/shared";
import { formatText } from "@/lib/text-formatter";
import type { Message } from "@/modules/chat/queryRag";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ChatContainer } from "../components/ChatContainer";
import { ResponseBubble } from "../components/ResponseBubble";
import { ChatHeader } from "../projectChat";

interface RetrievedContext {
  index: number;
  clause: string;
  distance: number;
}

interface ChatMessage {
  response: string;
  query: string;
  context: RetrievedContext[];
}

const STORAGE_NAMESPACE = "procedureAssistant_";

const getStorageItem = (key: string) => {
  let item;
  if (typeof window !== "undefined") {
    item = localStorage.getItem(STORAGE_NAMESPACE + key);
  }
  return item ? JSON.parse(item) : null;
};

const setStorageItem = (key: string, value: ChatMessage[]) => {
  localStorage.setItem(STORAGE_NAMESPACE + key, JSON.stringify(value));
};

const removeStorageItem = (key: string) => {
  localStorage.removeItem(STORAGE_NAMESPACE + key);
};

export function RiskAssistantProcedures({ org }: { org: string }) {
  const t = useTranslations();
  const backend = useBackend();
  const { trackCoreFeatureEvent } = useAnalytics();
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    return getStorageItem("chatMessages") || [];
  });

  const [query, setQuery] = useState("");
  const [selectedContextInfo, setSelectedContextInfo] = useState<{
    messageIndex: number;
  } | null>(null);

  const clearChat = () => {
    setMessages([]);
    setSelectedContextInfo(null);
    removeStorageItem("chatMessages");
  };

  // Handle CSV download
  const handleDownload = (messageIndex: number) => {
    const message = messages[messageIndex];

    const headers = [
      "Query",
      "Response",
      ...message.context.map((_, i) => `Source ${i + 1}`),
    ];
    const rowData = [
      message.query,
      message.response,
      ...message.context.map(
        (ctx) => `${ctx.clause} | Distance: ${ctx.distance}`,
      ),
    ];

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
  };

  async function submitQuery(_payload: ChatSubmitPayload) {
    if (!query.trim() || isLoading) return;
    setIsLoading(true);

    const chatHistory: Message[] = messages.flatMap((msg) => [
      { role: "user", content: msg.query },
      { role: "assistant", content: msg.response },
    ]);

    const messagesArray: Message[] = [
      ...chatHistory,
      { role: "user", content: query },
    ];

    try {
      const response = await handleErrors(
        backend.client.POST("/legacy/orb-procedure-assistant", {
          body: {
            messages: messagesArray,
          },
        }),
      );

      const { body, retrieved_context } = response;

      const newMessage: ChatMessage = {
        response: body,
        query,
        context: retrieved_context,
      };

      const updatedMessages = [...messages, newMessage];
      setMessages(updatedMessages);
      setQuery("");
      setStorageItem("chatMessages", updatedMessages);

      // Track REX analysis completion
      trackCoreFeatureEvent("rex_analysis_completed", {
        org,
        query_length: query.length,
        feature_area: "procedures_assistant",
        has_comparison: false,
      });
    } catch (error) {
      console.error("Fetch error", { err: error });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col p-4">
      <ChatHeader text={t("sidebar.procedureAssistant")} />

      <ChatContainer>
        <div
          className={`h-full min-h-0 flex-1 transition-all duration-300 ${
            selectedContextInfo ? "mr-96" : ""
          }`}
        >
          <div className="h-full overflow-y-auto p-4 md:p-8">
            {messages.map((message, index) => (
              <div key={index} className="mb-8 border-b pb-4">
                <div className="mb-4">
                  <div className="flex justify-end">
                    <div className="max-w-[80%] rounded-lg bg-slate-700 px-4 py-2 text-white">
                      {message.query}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <ResponseBubble content={formatText(message.response)} />
                  <div className="mt-2 ml-2 flex space-x-2">
                    <button
                      onClick={() => handleDownload(index)}
                      className="flex items-center space-x-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 transition-colors hover:bg-slate-200 dark:bg-[#363636] dark:text-gray-200 dark:hover:bg-[#404040]"
                      title="Download CSV"
                    >
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                        />
                      </svg>
                      <span>{t("exportResponse")}</span>
                    </button>
                    <button
                      onClick={() =>
                        setSelectedContextInfo(
                          selectedContextInfo?.messageIndex === index
                            ? null
                            : { messageIndex: index },
                        )
                      }
                      className="flex items-center space-x-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 transition-colors hover:bg-slate-200 dark:bg-[#363636] dark:text-gray-200 dark:hover:bg-[#404040]"
                      title="Toggle Sources"
                    >
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span>{t("viewSources")}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-center">
                <Spinner size={40} />
              </div>
            )}
          </div>
        </div>

        {/* Context Panel */}
        {selectedContextInfo && (
          <div className="fixed top-[180px] right-4 bottom-[100px] w-96 overflow-y-auto rounded-xl border bg-white p-4 shadow-lg dark:border-[#404040] dark:bg-[#2d2d2d]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">{t("usedSources")} </h3>
              <button
                onClick={() => setSelectedContextInfo(null)}
                className="text-gray-500 hover:text-gray-700"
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
            {messages[selectedContextInfo.messageIndex].context.map(
              (context, index) => (
                <div
                  key={index}
                  className="mb-4 rounded-lg border border-gray-200 bg-gray-50 p-3"
                >
                  <div className="mb-1 text-sm text-gray-500">
                    {t("source")} {index + 1}
                  </div>
                  <div className="text-gray-700">{context.clause}</div>
                  {/* <div className="text-xs text-gray-500 mt-1">
                  Distance: {context.distance}
                </div> */}
                </div>
              ),
            )}
          </div>
        )}

        <ChatInput
          query={query}
          setQuery={setQuery}
          submitQuery={submitQuery}
          isLoading={isLoading}
          isDisabled={isLoading}
          clearChat={clearChat}
        />
      </ChatContainer>
    </div>
  );
}
