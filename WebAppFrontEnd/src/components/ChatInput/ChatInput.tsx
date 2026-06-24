"use client";

import { ArrowUpIcon } from "@/components/icons/ArrowUpIcon";
import { ChartIcon } from "@/components/icons/ChartIcon";
import { ListChecksIcon } from "@/components/icons/ListChecksIcon";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Loader2, Table2Icon, Trash, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type FC,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChatInputActionsDropdown } from "./ChatInputActionsDropdown";
import {
  type ChatDesiredOutput,
  type ChatSubmitPayload,
  ChatInputQuickAction,
  getChatInputPlaceholderMessageKey,
  quickActionToDesiredOutput,
} from "./QuickActions";

const TEXTAREA_MAX_HEIGHT_PX = 220;
const TEXTAREA_MIN_HEIGHT_PX = 44;

export type ChatInputProps = {
  query: string;
  setQuery: (query: string) => void;
  submitQuery: (payload: ChatSubmitPayload) => void | Promise<void>;
  onImprovePrompt?: (
    query: string,
    desiredOutput: ChatDesiredOutput,
  ) => Promise<string>;
  isLoading: boolean;
  isDisabled?: boolean;
  clearChat?: () => void;
  disabledMessage?: string;
};

const ChatInput: FC<ChatInputProps> = ({
  query,
  setQuery,
  submitQuery,
  onImprovePrompt,
  isLoading,
  isDisabled = false,
  clearChat,
  disabledMessage = "Please select required items",
}) => {
  const t = useTranslations();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isImprovingPrompt, setIsImprovingPrompt] = useState(false);
  const [quickAction, setQuickAction] = useState<ChatInputQuickAction | null>(
    null,
  );

  const charLimit = parseInt(process.env.INUT_CHAR_LIMIT || "2048", 10);

  const syncTextareaHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(
      Math.max(el.scrollHeight, TEXTAREA_MIN_HEIGHT_PX),
      TEXTAREA_MAX_HEIGHT_PX,
    );
    el.style.height = `${next}px`;
    el.style.overflowY =
      el.scrollHeight > TEXTAREA_MAX_HEIGHT_PX ? "auto" : "hidden";
  }, []);

  useLayoutEffect(() => {
    syncTextareaHeight();
  }, [query, syncTextareaHeight]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const input = e.target.value;
    if (input.length <= charLimit) {
      setQuery(input);
    }
  };

  const remainingChars = charLimit - query.length;
  const isNearLimit = remainingChars <= 50;

  const textareaPlaceholder = useMemo(
    () => t(getChatInputPlaceholderMessageKey(quickAction)),
    [quickAction, t],
  );

  const handleSubmit = useCallback(async () => {
    if (isLoading || query.trim() === "" || isDisabled) return;

    const message = query.trim();
    if (!message) return;

    const payload: ChatSubmitPayload = {
      message,
      desiredOutput: quickActionToDesiredOutput(quickAction),
    };

    await Promise.resolve(submitQuery(payload));
  }, [isLoading, query, isDisabled, quickAction, submitQuery]);

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50 shadow-md dark:border-slate-700 dark:bg-slate-900/80">
      <div className="flex min-h-[70px] items-center gap-2 px-8">
        <ChatInputActionsDropdown
          query={query}
          setQuery={setQuery}
          desiredOutput={quickActionToDesiredOutput(quickAction)}
          onImprovePrompt={onImprovePrompt}
          isLoading={isLoading}
          isImprovingPrompt={isImprovingPrompt}
          onImprovingChange={setIsImprovingPrompt}
          onSelectQuickAction={setQuickAction}
        />

        {quickAction && (
          <Button
            type="button"
            variant="ghost"
            className={cn(
              "group relative h-11 shrink-0 overflow-hidden rounded-lg border-0 p-0 shadow-none",
              "min-w-11 w-11 transition-[width,min-width,gap,padding,background-color] duration-200 ease-out",
              "!bg-chat-input-actions-trigger-open !text-white",
              "hover:!min-w-[3.75rem] hover:!w-auto hover:!px-2 hover:!bg-chat-input-actions-trigger-open-hover hover:!text-white",
              "[&_path]:!stroke-white",
            )}
            onClick={() => setQuickAction(null)}
            title={t("chatInput.actions.removeQuickAction")}
          >
            <span className="flex h-full w-full items-center justify-center gap-0 group-hover:gap-1.5">
              {quickAction === ChatInputQuickAction.GenerateTable && (
                <Table2Icon className="size-6 shrink-0" aria-hidden />
              )}
              {quickAction === ChatInputQuickAction.GenerateChart && (
                <ChartIcon className="size-6 shrink-0" aria-hidden />
              )}
              {quickAction === ChatInputQuickAction.ListSummarize && (
                <ListChecksIcon className="size-6 shrink-0" aria-hidden />
              )}
              <span className="flex w-0 shrink-0 justify-center overflow-hidden opacity-0 transition-[width,opacity] duration-200 group-hover:w-4 group-hover:opacity-100">
                <X className="size-4 shrink-0" strokeWidth={2.5} aria-hidden />
              </span>
            </span>
            <span className="sr-only">
              {t("chatInput.actions.removeQuickAction")}
            </span>
          </Button>
        )}

        <div className="min-w-0 flex-1 flex flex-col">
          <Textarea
            ref={textareaRef}
            value={query}
            maxLength={charLimit}
            onChange={handleInputChange}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !isLoading &&
                !isDisabled
              ) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={textareaPlaceholder}
            rows={1}
            className="box-border max-h-[220px] min-h-11 w-full resize-none rounded-lg border-0 bg-transparent px-3 text-[15px] leading-relaxed shadow-none text-slate-900 focus-visible:ring-0 focus-visible:ring-offset-0 dark:text-[#e4e4e4] dark:placeholder:text-slate-500
            placeholder:text-gray-400 placeholder:text-[15px] placeholder:font-normal"
          />
          {isImprovingPrompt && (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{t("chatInput.refiningPrompt")}</span>
            </div>
          )}
          {isNearLimit && (
            <div className="mt-1.5 text-right text-xs text-red-500 tabular-nums">
              {remainingChars} / {charLimit}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-end gap-2">
          <Button
            onClick={() => void handleSubmit()}
            disabled={isLoading || query.trim() === "" || isDisabled}
            title={isDisabled ? disabledMessage : ""}
            className={cn(
              "rounded-lg px-2 py-4 h-11",
              isLoading || query.trim() === "" || isDisabled
                ? "cursor-not-allowed bg-gray-400 dark:bg-[#4a4a4a]"
                : "bg-navbar-foreground hover:bg-chat-input-submit-hover",
              "text-white transition-colors duration-300 ease-out",
            )}
          >
            <ArrowUpIcon className="size-6" />
          </Button>
          {clearChat && (
            <Button
              onClick={clearChat}
              variant="destructive"
              className="rounded-lg min-h-11"
            >
              <Trash className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatInput;
