import { config } from "@/lib/config";
import type { ConverseResponse } from "@aws-sdk/client-bedrock-runtime";

function textModels() {
  if (config.AWS_REGION.toLowerCase().startsWith("eu-")) {
    return {
      sonnet: { modelId: "eu.anthropic.claude-sonnet-4-6" },
      haiku: { modelId: "eu.anthropic.claude-haiku-4-5-20251001-v1:0" },
    };
  }

  return {
    sonnet: { modelId: "global.anthropic.claude-sonnet-4-6" },
    haiku: { modelId: "global.anthropic.claude-haiku-4-5-20251001-v1:0" },
  };
}

export function getBedrockSonnetSpec() {
  return textModels().sonnet;
}

export function getBedrockHaikuSpec() {
  return textModels().haiku;
}

export function extractConverseOutputText(response: ConverseResponse): string {
  const textPart = response.output?.message?.content?.find(
    (block): block is { text: string } =>
      "text" in block && block.text !== null,
  );
  return textPart?.text ?? "No response generated.";
}
