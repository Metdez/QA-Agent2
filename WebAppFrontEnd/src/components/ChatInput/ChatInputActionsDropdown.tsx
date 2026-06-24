"use client";

import {
  type ChatDesiredOutput,
  ChatInputQuickAction,
} from "@/components/ChatInput/QuickActions";
import { ChartIcon } from "@/components/icons/ChartIcon";
import { ListChecksIcon } from "@/components/icons/ListChecksIcon";
import { PlusIcon } from "@/components/icons/PlusIcon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DropdownMenuToggleItem } from "@/components/shared/dropdown-menu-toggle-item";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslations } from "next-intl";
import { type FC } from "react";

import { SparklesIcon } from "@/components/icons/SparklesIcon";
import { Table2Icon } from "@/components/icons/Table2Icon";
import { cn } from "@/lib/utils";

export type ChatInputActionsDropdownProps = {
  query: string;
  setQuery: (query: string) => void;
  desiredOutput: ChatDesiredOutput;
  onImprovePrompt?: (
    query: string,
    desiredOutput: ChatDesiredOutput,
  ) => Promise<string>;
  isLoading: boolean;
  isImprovingPrompt: boolean;
  onImprovingChange: (isImproving: boolean) => void;
  onSelectQuickAction: (action: ChatInputQuickAction) => void;
};

export const ChatInputActionsDropdown: FC<ChatInputActionsDropdownProps> = ({
  query,
  setQuery,
  desiredOutput,
  onImprovePrompt,
  isLoading,
  isImprovingPrompt,
  onImprovingChange,
  onSelectQuickAction,
}) => {
  const t = useTranslations();

  const handleImprovePrompt = async () => {
    if (!onImprovePrompt || !query.trim() || isImprovingPrompt || isLoading)
      return;

    onImprovingChange(true);
    try {
      const improvedQuery = await onImprovePrompt(query, desiredOutput);
      setQuery(improvedQuery);
    } catch (error) {
      console.error("Failed to improve prompt", { err: error });
    } finally {
      onImprovingChange(false);
    }
  };

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  "h-11 shrink-0 rounded-lg border-0 p-0 shadow-none",
                  "bg-transparent text-muted-foreground",
                  "hover:!bg-chat-input-actions-trigger-open hover:!text-white",
                  "data-[state=open]:!bg-chat-input-actions-trigger-open data-[state=open]:!text-white",
                  "dark:data-[state=open]:!bg-chat-input-actions-trigger-open dark:data-[state=open]:!text-white",
                )}
              >
                <PlusIcon className="size-5" />
                <span className="sr-only">
                  {t("chatInput.actions.menuTooltip")}
                </span>
              </Button>
            </DropdownMenuTrigger>
          </span>
        </TooltipTrigger>
        <TooltipContent
          className="border-0 !bg-[var(--tooltip)] !text-[var(--tooltip-foreground)] shadow-md"
          arrowClassName={cn(
            "!bg-transparent !fill-[var(--tooltip)]",
            "[&_polygon]:!fill-[var(--tooltip)]",
          )}
        >
          {t("chatInput.actions.menuTooltip")}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="start"
        className="text-muted-foreground min-w-[18rem] rounded-lg p-0"
      >
        {onImprovePrompt && (
          <DropdownMenuItem
            className="cursor-pointer rounded-none px-4 py-3 flex items-center justify-center gap-2"
            onClick={handleImprovePrompt}
          >
            <span className="flex size-6 items-center justify-center">
              <SparklesIcon className="size-6 text-muted-foreground dark:text-white" />
            </span>
            <span className="w-36 text-center text-base text-muted-foreground dark:text-white">
              {isImprovingPrompt
                ? t("chatInput.refiningPrompt")
                : t("chatInput.refinePromptWithAI")}
            </span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator className="bg-border my-0 h-[1px]" />
        <DropdownMenuItem
          className="cursor-pointer rounded-none px-4 py-3 flex items-center justify-center gap-2"
          onClick={() =>
            onSelectQuickAction(ChatInputQuickAction.GenerateTable)
          }
        >
          <span className="flex size-6 items-center justify-center">
            <Table2Icon className="size-6 text-muted-foreground dark:text-white" />
          </span>
          <span className="w-36 text-center text-base text-muted-foreground dark:text-white">
            {t("chatInput.actions.generateTable")}
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer rounded-none px-4 py-3 flex items-center justify-center gap-2"
          onClick={() =>
            onSelectQuickAction(ChatInputQuickAction.GenerateChart)
          }
        >
          <span className="flex size-6 items-center justify-center">
            <ChartIcon className="size-6 text-muted-foreground dark:text-white" />
          </span>
          <span className="w-36 text-center text-base text-muted-foreground dark:text-white">
            {t("chatInput.actions.generateChart")}
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer rounded-none px-4 py-3 flex items-center justify-center gap-2"
          onClick={() =>
            onSelectQuickAction(ChatInputQuickAction.ListSummarize)
          }
        >
          <span className="flex size-6 items-center justify-center">
            <ListChecksIcon className="size-6 text-muted-foreground dark:text-white" />
          </span>
          <span className="w-36 text-center text-base text-muted-foreground dark:text-white">
            {t("chatInput.actions.listSummarize")}
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-border my-0 h-[1px]" />
        <DropdownMenuToggleItem
          label={t("chatInput.actions.webSearch")}
          disabled={true}
          className={cn(
            "!cursor-not-allowed rounded-none px-6 py-5 text-center flex items-center justify-center",
            "text-muted-foreground dark:text-white",
            "disabled:opacity-100",
          )}
          checked={false}
          onCheckedChange={() => {}}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
