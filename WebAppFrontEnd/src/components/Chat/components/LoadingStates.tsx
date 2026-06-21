import { ResponseBubble } from "@/components/Chat/components/ResponseBubble";
import { formatText } from "@/lib/text-formatter";
import { ChatBotAvatar } from "./ChatBotAvatar";
import { LoadingResponseSkeleton } from "./LoadingResponseSkeleton";

export { LoadingStates };

interface LoadingStatesProps {
  pendingMessage?: string;
  pendingResponse?: string;
}

function LoadingStates({
  pendingMessage,
  pendingResponse,
}: LoadingStatesProps) {
  return (
    <div>
      {pendingMessage && (
        <div className="mb-4">
          <div className="flex justify-end">
            <div className="relative max-w-[80%]">
              <div className="relative z-[1] rounded-sm rounded-tr-none rounded-br-lg bg-navbar-foreground px-5 py-2 text-base font-normal leading-relaxed text-white">
                {pendingMessage}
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
      )}

      <div className="animate-in fade-in-0 slide-in-from-left-2 duration-300">
        {pendingResponse ? (
          <ResponseBubble content={formatText(pendingResponse)} />
        ) : (
          <div className="w-full max-w-[80%] rounded-lg p-4">
            <LoadingResponseSkeleton className="size-full w-full" />
          </div>
        )}
      </div>

      <div className="mt-2 ml-2 flex items-center gap-2 animate-in fade-in-0 slide-in-from-left-2 duration-300">
        <ChatBotAvatar loadingSkeleton={!pendingResponse} />
      </div>
    </div>
  );
}
