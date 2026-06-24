export enum ChatInputQuickAction {
  GenerateTable = "generate_table",
  GenerateChart = "generate_chart",
  ListSummarize = "list_summarize",
}

export type ChatDesiredOutput = "default" | "table" | "graph" | "summary";

export function quickActionToDesiredOutput(
  quickAction: ChatInputQuickAction | null,
): ChatDesiredOutput {
  switch (quickAction) {
    case ChatInputQuickAction.GenerateTable:
      return "table";
    case ChatInputQuickAction.GenerateChart:
      return "graph";
    case ChatInputQuickAction.ListSummarize:
      return "summary";
    default:
      return "default";
  }
}

export type ChatSubmitPayload = {
  message: string;
  desiredOutput: ChatDesiredOutput;
};

export type ChatInputPlaceholderMessageKey =
  | "chatInput.chatPlaceholder"
  | "chatInput.actions.placeholderGenerateTable"
  | "chatInput.actions.placeholderGenerateChart"
  | "chatInput.actions.placeholderGenerateList";

export const getChatInputPlaceholderMessageKey = (
  quickAction: ChatInputQuickAction | null,
): ChatInputPlaceholderMessageKey => {
  switch (quickAction) {
    case ChatInputQuickAction.GenerateTable:
      return "chatInput.actions.placeholderGenerateTable";
    case ChatInputQuickAction.GenerateChart:
      return "chatInput.actions.placeholderGenerateChart";
    case ChatInputQuickAction.ListSummarize:
      return "chatInput.actions.placeholderGenerateList";
    default:
      return "chatInput.chatPlaceholder";
  }
};
