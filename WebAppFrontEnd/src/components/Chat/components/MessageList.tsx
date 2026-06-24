import { forwardRef } from "react";
import { ChatMessage } from "../projectChat/types";
import { ChatBotAvatar } from "./ChatBotAvatar";
import { LoadingStates } from "./LoadingStates";
import { MessageItem } from "./MessageItem";

export { MessageList };

interface MessageListProps {
  messages: ChatMessage[];
  contextExplorerOpenMessage?: ChatMessage;
  onDownload: (messageIndex: number) => void;
  onToggleSources: (message: ChatMessage) => void;
  onFeedback: (messageId: string, type: "POSITIVE" | "NEGATIVE") => void;
  onCitationNavigate: (message: ChatMessage, index: number) => void;
  isLoading?: boolean;

  pendingMessage?: string;
  pendingResponse?: string;
}

const MessageList = forwardRef<HTMLDivElement, MessageListProps>(
  function MessageList(
    {
      messages,
      contextExplorerOpenMessage,
      onDownload,
      onToggleSources,
      onFeedback,
      onCitationNavigate,
      isLoading,
      pendingMessage,
      pendingResponse,
    },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className="flex flex-col flex-1 overflow-y-auto p-4 md:p-8"
      >
        {messages.length === 0 && !isLoading && (
          <div className="mb-6 animate-in fade-in-0 slide-in-from-left-2 duration-300">
            <ChatBotAvatar />
          </div>
        )}

        {messages.map((message, messageIdx) => (
          <MessageItem
            key={message.id}
            message={message}
            messageIndex={messageIdx}
            showBrandByActions={
              messageIdx === messages.length - 1 && !isLoading
            }
            isSourcesOpen={contextExplorerOpenMessage?.id === message.id}
            onDownload={onDownload}
            onToggleSources={() => onToggleSources(message)}
            onFeedback={onFeedback}
            onCitationNavigate={(index) => onCitationNavigate(message, index)}
          />
        ))}

        {isLoading && (
          <LoadingStates
            pendingMessage={pendingMessage}
            pendingResponse={pendingResponse}
          />
        )}
      </div>
    );
  },
);
