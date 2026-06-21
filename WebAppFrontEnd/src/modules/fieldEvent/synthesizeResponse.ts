import { bedrockRuntimeClient } from "@/lib/aws-clients";
import {
  extractConverseOutputText,
  getBedrockHaikuSpec,
} from "@/lib/bedrock-config";
import { ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

const SYSTEM_PROMPT = `\
You are an expert construction project assistant. You are given a construction issue description in <issue_description> XML tags, and a list of query-answer pairs in <answers> XML tags that address the specific issue.

### Your Task:
Provide a very brief summary of the issue, with the answers in mind. Pay special attention to information in the <next_steps> XML tag. Then use the information provided to explain what the next steps are; you are providing action items for the issue.

### Guidelines:
1. **Combine Information**: Merge relevant details from all answers into a single unified explanation. Avoid redundancy. Do not include text that is in square brackets, i.e. '[ ]'.
2. **Be Accurate & Neutral**: Do not fabricate details or assumptions beyond what is given in the answers.
3. **Structure the Response**:
   - **Issue Report**
   Start with the concise **summary** of the issue and how it is tackled, listing the main risks and obligations extracted from the information provided. No more than 50 words.
   - **Action Items**
   End with the next steps in a bullet list or numbered list format based on the provided information (include inferences as inferences if they are logical next steps).
5. **Length**: 100 words maximum.
6. **i18n**: Use the same language as the issue description.
`;

export async function synthesizeResponses({
  eventDescription,
  perQueryResults,
  nextSteps,
}: {
  eventDescription: string;
  perQueryResults: { query: string; response: string }[];
  nextSteps: string;
}): Promise<string> {
  const combinedAnswers = perQueryResults
    .map((res, i) => `Answer ${i + 1} (Query: ${res.query}):\n${res.response}`)
    .join("\n\n");

  const userPrompt = `<issue_description>
${eventDescription}
</issue_description>

<answers>
${combinedAnswers}
</answers>

<next_steps>
${nextSteps}
</next_steps>

Now synthesize them into one unified response:`;

  const { modelId } = getBedrockHaikuSpec();

  const response = await bedrockRuntimeClient.send(
    new ConverseCommand({
      modelId,
      messages: [
        {
          role: "user",
          content: [{ text: userPrompt }],
        },
      ],
      system: [{ text: SYSTEM_PROMPT }],
      inferenceConfig: {
        maxTokens: 500,
        temperature: 0.3,
      },
    }),
  );

  return extractConverseOutputText(response);
}
