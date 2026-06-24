import Spinner from "@/components/spinning_progress_bar";
import { formatText } from "@/lib/text-formatter";
import { useTranslations } from "next-intl";
import { Dispatch, forwardRef, SetStateAction } from "react";
import { ChatMessage, Project } from "./types";

export { MessageList };

interface MessageListProps {
  messages: ChatMessage[];
  PROJECT_ORDER: Record<Project, number>;
  selectedContextInfo?: {
    messageIndex: number;
    project?: string | undefined;
  } | null;
  onDownload: (messageIndex: number, project?: string) => void;
  setSelectedContextInfo: Dispatch<
    SetStateAction<{
      messageIndex: number;
      project?: string;
    } | null>
  >;
}

const MessageList = forwardRef<HTMLDivElement, MessageListProps>(
  function MessageList(
    {
      messages,
      PROJECT_ORDER,
      selectedContextInfo,
      onDownload,
      setSelectedContextInfo,
    },
    ref,
  ) {
    const t = useTranslations();

    return (
      <div ref={ref} className="h-full overflow-y-auto p-4 md:p-8">
        {messages.map((message, messageIdx) => (
          <div key={messageIdx} className="mb-8 pb-4">
            {/* User Message */}
            <div className="mb-4 flex justify-end">
              <div className="max-w-[80%] rounded-lg bg-green-600 px-4 py-2 text-white">
                {message.query}
              </div>
            </div>

            {/* Project Responses */}
            {Object.entries(message.responses)
              .sort(
                ([a], [b]) =>
                  PROJECT_ORDER[a as Project] - PROJECT_ORDER[b as Project],
              )
              .map(([project, { response, isLoading }]) => (
                <div key={`${messageIdx}-${project}`} className="mt-4">
                  {isLoading ? (
                    <div className="flex items-center space-x-2">
                      <Spinner size={20} />
                      <span className="text-sm text-gray-500 dark:text-gray-400">
                        {t("processing")} {project}...
                      </span>
                    </div>
                  ) : (
                    <div className="mb-4">
                      <div className="max-w-[80%] rounded-lg bg-gray-100 px-4 py-2 dark:bg-[#363636]">
                        <div className="mb-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                          {project}
                        </div>
                        <div
                          className="dark:text-[#e4e4e4]"
                          dangerouslySetInnerHTML={{
                            __html: formatText(response || ""),
                          }}
                        />
                      </div>
                      <div className="mt-2 flex space-x-2">
                        <button
                          onClick={() => onDownload(messageIdx, project)}
                          className="flex items-center space-x-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 transition-colors hover:bg-slate-200 dark:bg-[#363636] dark:text-gray-200 dark:hover:bg-[#404040]"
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
                              selectedContextInfo?.messageIndex ===
                                messageIdx &&
                                selectedContextInfo?.project === project
                                ? null
                                : { messageIndex: messageIdx, project },
                            )
                          }
                          className="flex items-center space-x-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 transition-colors hover:bg-slate-200 dark:bg-[#363636] dark:text-gray-200 dark:hover:bg-[#404040]"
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
                  )}
                </div>
              ))}

            {/* Comparison Section */}
            {message.comparison && (
              <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-[#404040] dark:bg-[#363636]">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                    {t("multiProjectAnalysis")}{" "}
                  </h3>
                  {!message.comparison.isLoading && (
                    <button
                      onClick={() => onDownload(messageIdx)}
                      className="flex items-center rounded-sm bg-green-600 px-3 py-1 text-sm text-white transition-colors hover:bg-green-700"
                    >
                      <svg
                        className="mr-1 h-4 w-4"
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
                      <span>{t("exportResponse")} </span>
                    </button>
                  )}
                </div>
                {message.comparison.isLoading ? (
                  <div className="flex items-center space-x-2 py-4">
                    <Spinner size={20} />
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      {t("generatingComparison")}{" "}
                    </span>
                  </div>
                ) : (
                  <div className="prose dark:prose-invert max-w-none">
                    <div
                      className="dark:text-[#e4e4e4]"
                      dangerouslySetInnerHTML={{
                        __html: formatText(message.comparison.response || ""),
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  },
);
