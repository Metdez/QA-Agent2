import type { GetMessageContextsResponse } from "./[chatSessionId]/messages/[messageId]/contexts/route";
import type {
  UpdateMessageInput,
  UpdateMessageResponse,
} from "./[chatSessionId]/messages/[messageId]/route";
import type {
  PostMessageInput,
  PostMessageOutput,
} from "./[chatSessionId]/messages/stream/route";
import type {
  DeleteSessionResponse,
  GetSessionResponse,
  PatchSessionResponse,
} from "./[chatSessionId]/route";
import type {
  ImproveMessagePromptInput,
  ImproveMessagePromptResponse,
} from "./improve-query/route";
import type {
  DeleteSessionsInput,
  DeleteSessionsOutput,
  ListSessionsResponse,
} from "./route";
import type { CreateSessionInput, CreateSessionOutput } from "./stream/route";

import { fetchNdjsonStream } from "@/lib/fetchNdjsonStream";
import { request } from "@/lib/request";
import { z } from "zod/v4";

type ChatSelectionPayload =
  | { documentVersionIds: string[]; useProjectIndex?: never }
  | { useProjectIndex: true; documentVersionIds?: never };

type StreamCreateSessionInput = Omit<
  CreateSessionInput,
  "documentVersionIds" | "useProjectIndex"
> &
  ChatSelectionPayload;
type StreamPostMessageInput = Omit<
  PostMessageInput,
  "documentVersionIds" | "useProjectIndex"
> &
  ChatSelectionPayload;

export type {
  CreateSessionInput,
  CreateSessionOutput,
  DeleteSessionResponse,
  DeleteSessionsInput,
  DeleteSessionsOutput,
  GetMessageContextsResponse,
  GetSessionResponse,
  ImproveMessagePromptInput,
  ImproveMessagePromptResponse,
  ListSessionsResponse,
  PatchSessionResponse,
  PostMessageInput,
  PostMessageOutput,
  UpdateMessageInput,
  UpdateMessageResponse,
};

export {
  createSessionStream,
  deleteSession,
  deleteSessions,
  getMessageContexts,
  getSession,
  improveMessagePrompt,
  listSessions,
  postMessageStream,
  updateMessage,
  updateSession,
};

const listSessions = (orgId: string, projectId: string) =>
  request<ListSessionsResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats`,
  );

const getSession = (orgId: string, projectId: string, chatSessionId: string) =>
  request<GetSessionResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats/${encodeURIComponent(chatSessionId)}`,
  );

const createSessionStream = async (
  orgId: string,
  projectId: string,
  input: StreamCreateSessionInput,
  handlers: {
    onToken: (token: string) => void;
  },
) => {
  const outcome: { session?: CreateSessionOutput } = {};

  await fetchNdjsonStream<unknown>(
    `/api/orgs/${orgId}/projects/${projectId}/chats/stream`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    (rawEvent) => {
      const event: StreamEvent = streamEventSchema.parse(rawEvent);
      if (event.type === "token") handlers.onToken(event.content);
      if (event.type === "final") outcome.session = event.session;
      if (event.type === "error") throw new Error(event.content);
    },
  );

  if (outcome.session === undefined) {
    throw new Error("Streaming request did not return a final session");
  }

  return outcome.session;
};

const updateSession = (
  orgId: string,
  projectId: string,
  chatSessionId: string,
  data: Record<string, unknown>,
) =>
  request<PatchSessionResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats/${encodeURIComponent(chatSessionId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );

const deleteSession = (
  orgId: string,
  projectId: string,
  chatSessionId: string,
) =>
  request<DeleteSessionResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats/${encodeURIComponent(chatSessionId)}`,
    { method: "DELETE" },
  );

const deleteSessions = (
  orgId: string,
  projectId: string,
  sessionIds: string[],
) =>
  request<DeleteSessionsOutput>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats`,
    {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionIds }),
    },
  );

const streamEventSchema = z.union([
  z.object({
    type: z.literal("token"),
    content: z.string(),
  }),
  z.object({
    type: z.literal("final"),
    session: z.any(),
  }),
  z.object({
    type: z.literal("error"),
    content: z.string(),
  }),
  z.object({
    type: z.literal("done"),
  }),
]);
type StreamEvent = z.infer<typeof streamEventSchema>;

const postMessageStream = async (
  orgId: string,
  projectId: string,
  chatSessionId: string,
  input: StreamPostMessageInput,
  handlers: {
    onToken: (token: string) => void;
  },
) => {
  const outcome: { session?: PostMessageOutput } = {};

  await fetchNdjsonStream<unknown>(
    `/api/orgs/${orgId}/projects/${projectId}/chats/${chatSessionId}/messages/stream`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    (rawEvent) => {
      const event: StreamEvent = streamEventSchema.parse(rawEvent);
      if (event.type === "token") handlers.onToken(event.content);
      if (event.type === "final") outcome.session = event.session;
      if (event.type === "error") throw new Error(event.content);
    },
  );

  if (outcome.session === undefined) {
    throw new Error("Streaming request did not return a final session");
  }

  return outcome.session;
};

const improveMessagePrompt = (
  orgId: string,
  projectId: string,
  input: ImproveMessagePromptInput,
) =>
  request<ImproveMessagePromptResponse>(
    `/api/orgs/${orgId}/projects/${projectId}/chats/improve-query`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );

const updateMessage = (
  orgId: string,
  projectId: string,
  chatSessionId: string,
  messageId: string,
  data: UpdateMessageInput,
): ReturnType<typeof request<UpdateMessageResponse>> =>
  request<UpdateMessageResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats/${encodeURIComponent(chatSessionId)}/messages/${encodeURIComponent(messageId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );

const getMessageContexts = (
  orgId: string,
  projectId: string,
  chatSessionId: string,
  messageId: string,
) =>
  request<GetMessageContextsResponse>(
    `/api/orgs/${encodeURIComponent(orgId)}/projects/${encodeURIComponent(projectId)}/chats/${encodeURIComponent(chatSessionId)}/messages/${encodeURIComponent(messageId)}/contexts`,
  );
