import { getOrgNameById } from "@/db";
import type { components } from "@/lib/api/backend/api-definitions";
import {
  getServerBackendFetch,
  getServerBackendToken,
} from "@/lib/api/backend/server";
import { getCorrelationId } from "@/lib/logs";
import { handleErrors } from "@/lib/api/backend/shared";
import type { ChatAIModel } from "@/lib/chatAiModel";
import { config } from "@/lib/config";
import { fetchNdjsonStream } from "@/lib/fetchNdjsonStream";
import {
  resolveDocumentVersionsByFileIds,
  resolveFilesForRag,
} from "@/modules/document/resolveFilesForRag";
import { z } from "zod/v4";

import type { ChatDesiredOutput } from "@/components/ChatInput/QuickActions";

export type { ChatDesiredOutput };

export type Message = { role: "user" | "assistant"; content: string };

export { ChatAIModel, DEFAULT_CHAT_AI_MODEL } from "@/lib/chatAiModel";
export type RetrievedContext =
  components["schemas"]["enlaye_core__rag__reranking__RetrievedContext"];

export type ResolvedFile = Awaited<
  ReturnType<typeof resolveFilesForRag>
>[number];

const streamEventSchema = z.union([
  z.object({
    type: z.literal("token"),
    content: z.string().optional(),
  }),
  z.object({
    type: z.literal("final"),
    response: z.string(),
    contexts: z.array(z.any()),
    retrieval_count: z.number(),
  }),
  z.object({
    type: z.literal("error"),
    content: z.string().optional(),
  }),
  z.object({
    type: z.literal("done"),
  }),
]);

export async function queryRag({
  agenticChat,
  query,
  documentVersionIds,
  useProjectIndex,
  orgId,
  projectId,
  conversationHistory,
  projectName,
  locale,
  model,
  desiredOutput,
}: {
  agenticChat: boolean;
  query: string;
  documentVersionIds: string[];
  useProjectIndex: boolean;
  orgId: string;
  projectId: string;
  conversationHistory?: Message[];
  projectName: string;
  locale: string;
  model?: ChatAIModel;
  desiredOutput?: ChatDesiredOutput;
}) {
  const orgName = await getOrgNameById(orgId);
  const preResolvedFiles = useProjectIndex
    ? []
    : await resolveFilesForRag({ orgId, projectId, documentVersionIds });

  const files = preResolvedFiles.map((f) => ({
    file_id: f.fileId,
    file_name: f.fileName,
  }));

  const client = await getServerBackendFetch();

  const data = await handleErrors(
    client.POST(agenticChat ? "/chat/query" : "/rag/query", {
      body: {
        query,
        ...(useProjectIndex ? { project_id: projectId } : { files }),
        conversation_history: conversationHistory,
        project_name: projectName,
        locale,
        metrics: { org_name: orgName },
        ...(agenticChat && model !== undefined ? { model } : {}),
        ...(agenticChat ? { desired_output: desiredOutput ?? "default" } : {}),
      },
    }),
  );

  const resolvedFiles = useProjectIndex
    ? await resolveDocumentVersionsByFileIds({
        orgId,
        projectId,
        fileIds: [
          ...new Set(data.contexts.map((c) => c.matched_subchunk.file_id)),
        ],
      })
    : preResolvedFiles;

  return {
    response: data.response,
    contexts: data.contexts,
    retrieval_count: data.retrieval_count,
    resolvedFiles,
  };
}

export async function queryRagStream({
  agenticChat,
  query,
  documentVersionIds,
  useProjectIndex,
  orgId,
  projectId,
  conversationHistory,
  projectName,
  locale,
  model,
  desiredOutput,
  onToken,
}: {
  agenticChat: boolean;
  query: string;
  documentVersionIds: string[];
  useProjectIndex: boolean;
  orgId: string;
  projectId: string;
  conversationHistory?: Message[];
  projectName: string;
  locale: string;
  model?: ChatAIModel;
  desiredOutput?: ChatDesiredOutput;
  onToken: (token: string) => void;
}) {
  const orgName = await getOrgNameById(orgId);
  const preResolvedFiles = useProjectIndex
    ? []
    : await resolveFilesForRag({ orgId, projectId, documentVersionIds });

  const files = preResolvedFiles.map((f) => ({
    file_id: f.fileId,
    file_name: f.fileName,
  }));

  const token = await getServerBackendToken();
  const streamPath = agenticChat ? "/chat/query/stream" : "/rag/query/stream";
  type FinalPayload = {
    response: string;
    contexts: RetrievedContext[];
    retrieval_count: number;
  };
  const outcome: { final?: FinalPayload } = {};

  await fetchNdjsonStream<unknown>(
    `${config.NEXT_PUBLIC_BACKEND_API_URL}${streamPath}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "x-correlation-id": getCorrelationId(),
      },
      body: JSON.stringify({
        query,
        ...(useProjectIndex ? { project_id: projectId } : { files }),
        conversation_history: conversationHistory,
        project_name: projectName,
        locale,
        metrics: { org_name: orgName },
        ...(model !== undefined ? { model } : {}),
        ...(agenticChat ? { desired_output: desiredOutput ?? "default" } : {}),
      }),
    },
    (raw) => {
      const event = streamEventSchema.parse(raw);
      if (event.type === "token" && event.content) {
        onToken(event.content);
      } else if (event.type === "final") {
        outcome.final = event;
      } else if (event.type === "error") {
        throw new Error(event.content ?? "Streaming query failed");
      }
    },
  );

  const finalPayload = outcome.final;
  if (finalPayload === undefined) {
    throw new Error("Streaming query did not return a final payload");
  }

  const resolvedFiles = useProjectIndex
    ? await resolveDocumentVersionsByFileIds({
        orgId,
        projectId,
        fileIds: [
          ...new Set(
            finalPayload.contexts.map((c) => c.matched_subchunk.file_id),
          ),
        ],
      })
    : preResolvedFiles;

  return {
    response: finalPayload.response,
    contexts: finalPayload.contexts,
    retrieval_count: finalPayload.retrieval_count,
    resolvedFiles,
  };
}
