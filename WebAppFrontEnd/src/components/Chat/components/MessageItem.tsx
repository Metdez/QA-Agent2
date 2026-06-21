import { ResponseBubble } from "@/components/Chat/components/ResponseBubble";
import { formatText } from "@/lib/text-formatter";
import { ChatMessage } from "../projectChat/types";
import { ChatBotAvatar } from "./ChatBotAvatar";
import { MessageActions } from "./MessageActions";

export { MessageItem };

interface MessageItemProps {
  message: ChatMessage;
  messageIndex: number;
  /** Logo left of actions for the latest assistant row only */
  showBrandByActions?: boolean;
  isSourcesOpen: boolean;
  onDownload: (messageIndex: number) => void;
  onToggleSources: () => void;
  onFeedback: (messageId: string, type: "POSITIVE" | "NEGATIVE") => void;
  onCitationNavigate: (index: number) => void;
}

function MessageItem({
  message,
  messageIndex,
  showBrandByActions = false,
  isSourcesOpen,
  onDownload,
  onToggleSources,
  onFeedback,
  onCitationNavigate,
}: MessageItemProps) {
  return (
    <div>
      {/* User Query */}
      <div className="mb-4">
        <div className="flex justify-end">
          <div className="relative max-w-[80%]">
            <div className="relative z-[1] rounded-sm rounded-tr-none rounded-br-lg bg-navbar-foreground px-5 py-2 text-base font-normal leading-relaxed text-white">
              {message.query}
            </div>
            <svg
              className="pointer-events-none absolute top-0 left-full z-[1] h-[20px] w-[21px] translate-x-[calc(-50%_-_2px)] overflow-visible text-navbar-foreground"
              viewBox="0 0 21 20"
              aria-hidden
            >
              <path
                fill="currentColor"
                d="M20.0469 0.000973045L12.1715 19.5L0.000106276 -0.000904722L20.0469 0.000973045Z"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Response */}
      <div>
        <div className="animate-in fade-in-0 slide-in-from-left-2 duration-300">
          <ResponseBubble
            content={formatText(message.response)}
            isSelected={isSourcesOpen}
            onCitationNavigate={onCitationNavigate}
          />
        </div>

        <MessageActions
          leading={showBrandByActions ? <ChatBotAvatar /> : undefined}
          messageId={message.id}
          messageIndex={messageIndex}
          response={message.response}
          feedback={message.feedback ?? undefined}
        >
          <MessageActions.ViewSources
            onClick={onToggleSources}
            active={isSourcesOpen}
          />

          <MessageActions.Download onDownload={onDownload} />
          <MessageActions.Copy />
          <MessageActions.Feedback onFeedback={onFeedback} />
        </MessageActions>
      </div>
    </div>
  );
}
