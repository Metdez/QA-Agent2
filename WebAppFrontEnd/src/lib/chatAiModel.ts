import { z } from "zod/v4";

export enum ChatAIModel {
  Sonnet = "sonnet",
  Haiku = "haiku",
}

export const DEFAULT_CHAT_AI_MODEL = ChatAIModel.Sonnet;

export const chatAiModelSchema = z.enum([
  ChatAIModel.Sonnet,
  ChatAIModel.Haiku,
]);

export const chatDesiredOutputOptions: [
  "default",
  "table",
  "graph",
  "summary",
] = ["default", "table", "graph", "summary"];

export const chatDesiredOutputSchema = z.enum(chatDesiredOutputOptions);

export type ChatDesiredOutput = z.infer<typeof chatDesiredOutputSchema>;
