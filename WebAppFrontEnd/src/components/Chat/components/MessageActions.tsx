import { BookOpenCheckIcon } from "@/components/icons/BookOpenCheckIcon";
import { CopyIcon } from "@/components/icons/CopyIcon";
import { ThumbsDownIcon } from "@/components/icons/ThumbsDownIcon";
import { ThumbsUpIcon } from "@/components/icons/ThumbsUpIcon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Check, DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  useContext,
  useRef,
  useState,
  type FC,
  type SVGProps,
} from "react";

export { MessageActions };

// Context for sharing message data between compound components
interface MessageActionsContextValue {
  messageId: string;
  messageIndex: number;
  response: string;
  feedback?: "POSITIVE" | "NEGATIVE";
}

const MessageActionsContext = createContext<MessageActionsContextValue | null>(
  null,
);

function useMessageActionsContext() {
  const context = useContext(MessageActionsContext);
  if (!context) {
    throw new Error(
      "MessageActions compound components must be used within MessageActions",
    );
  }
  return context;
}

const SuccessCheckIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
  <Check {...props} strokeWidth={1.5} />
);

const IdleDownloadIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
  <DownloadIcon {...props} strokeWidth={1.5} />
);

function useSuccessBurstFeedback() {
  const [success, setSuccess] = useState(false);
  const [burst, setBurst] = useState(false);
  const resetSuccessRef = useRef<number | null>(null);
  const resetBurstRef = useRef<number | null>(null);

  const notifySuccess = () => {
    setBurst(true);
    setSuccess(true);

    if (resetBurstRef.current) clearTimeout(resetBurstRef.current);
    if (resetSuccessRef.current) clearTimeout(resetSuccessRef.current);

    resetBurstRef.current = window.setTimeout(() => {
      setBurst(false);
      resetBurstRef.current = null;
    }, 460);
    resetSuccessRef.current = window.setTimeout(() => {
      setSuccess(false);
      resetSuccessRef.current = null;
    }, 2000);
  };

  return { success, burst, notifySuccess };
}

// Main compound component
interface MessageActionsProps {
  messageId: string;
  messageIndex: number;
  response: string;
  feedback?: "POSITIVE" | "NEGATIVE";
  leading?: React.ReactNode;
  children: React.ReactNode;
}

const MessageActionTooltip = ({
  icon: Icon,
  label,
  onClick,
  className,
}: {
  icon: FC<SVGProps<SVGSVGElement>>;
  label: string;
  onClick: () => void;
  className?: string;
}) => {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          className={cn(
            "cursor-pointer rounded-full flex items-center justify-center p-2 bg-transparent text-muted-foreground transition-all duration-300 ease-in-out hover:scale-110 dark:bg-muted dark:text-foreground dark:hover:bg-accent",
            className,
          )}
          aria-label={label}
        >
          <Icon className="size-5" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent
        className="border-0 !bg-[var(--tooltip)] !text-[var(--tooltip-foreground)] shadow-md"
        arrowClassName={cn(
          "!bg-transparent !fill-[var(--tooltip)]",
          "[&_polygon]:!fill-[var(--tooltip)]",
        )}
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
};

function MessageActions({
  messageId,
  messageIndex,
  response,
  feedback,
  leading,
  children,
}: MessageActionsProps) {
  const contextValue: MessageActionsContextValue = {
    messageId,
    messageIndex,
    response,
    feedback,
  };

  return (
    <MessageActionsContext.Provider value={contextValue}>
      <div className="flex items-center">
        {leading}
        <div className="flex items-center space-x-2">{children}</div>
      </div>
    </MessageActionsContext.Provider>
  );
}

// Compound components
function DownloadButton({
  onDownload,
}: {
  onDownload: (messageIndex: number) => void;
}) {
  const { messageIndex } = useMessageActionsContext();
  const t = useTranslations();
  const { success, burst, notifySuccess } = useSuccessBurstFeedback();

  const handleDownload = () => {
    onDownload(messageIndex);
    notifySuccess();
  };

  return (
    <MessageActionTooltip
      icon={success ? SuccessCheckIcon : IdleDownloadIcon}
      label={success ? t("downloadedResponse") : t("downloadResponse")}
      onClick={handleDownload}
      className={cn(
        success &&
          "bg-green-100 text-green-800 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-100 dark:hover:bg-green-900/60",
        burst && "motion-safe:animate-copy-burst",
      )}
    />
  );
}

function ViewSources({
  onClick,
  active,
}: {
  onClick: () => void;
  active: boolean;
}) {
  const t = useTranslations();
  return (
    <MessageActionTooltip
      icon={BookOpenCheckIcon}
      label={t("viewSources")}
      onClick={onClick}
      className={cn(active && "border-2 border-[#0076BA]")}
    />
  );
}

function CopyResponse() {
  const { response } = useMessageActionsContext();
  const t = useTranslations();
  const { success: copied, burst, notifySuccess } = useSuccessBurstFeedback();

  const handleCopy = () => {
    void navigator.clipboard.writeText(response).then(notifySuccess);
  };

  return (
    <MessageActionTooltip
      icon={copied ? SuccessCheckIcon : CopyIcon}
      label={copied ? t("copiedResponse") : t("copyResponse")}
      onClick={handleCopy}
      className={cn(
        copied &&
          "bg-green-100 text-green-800 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-100 dark:hover:bg-green-900/60",
        burst && "motion-safe:animate-copy-burst",
      )}
    />
  );
}

function FeedbackButtons({
  onFeedback,
}: {
  onFeedback: (messageId: string, type: "POSITIVE" | "NEGATIVE") => void;
}) {
  const { messageId, feedback } = useMessageActionsContext();
  const t = useTranslations();

  const idle =
    "text-muted-foreground transition-all duration-300 ease-in-out hover:scale-110 dark:bg-muted dark:text-foreground dark:hover:bg-accent";

  return (
    <>
      <MessageActionTooltip
        icon={ThumbsUpIcon}
        label={t("positiveFeedback")}
        onClick={() => onFeedback(messageId, "POSITIVE")}
        className={cn(
          feedback === "POSITIVE"
            ? "bg-green-200 text-green-800 hover:bg-green-300 dark:bg-green-900/40 dark:text-green-100 dark:hover:bg-green-900/60"
            : idle,
        )}
      />

      <MessageActionTooltip
        icon={ThumbsDownIcon}
        label={t("negativeFeedback")}
        onClick={() => onFeedback(messageId, "NEGATIVE")}
        className={cn(
          feedback === "NEGATIVE"
            ? "bg-red-200 text-red-800 hover:bg-red-300 dark:bg-red-900/40 dark:text-red-100 dark:hover:bg-red-900/60"
            : idle,
        )}
      />
    </>
  );
}

// Attach compound components to main component
MessageActions.Download = DownloadButton;
MessageActions.ViewSources = ViewSources;
MessageActions.Copy = CopyResponse;
MessageActions.Feedback = FeedbackButtons;
