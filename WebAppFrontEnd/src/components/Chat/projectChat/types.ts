import type { GetSessionResponse } from "@/app/api/orgs/[orgId]/projects/[projectId]/chats/api";

type ChatMessage = GetSessionResponse["projectChatMessages"][number];

export type { ChatMessage, GetSessionResponse as ChatSession };
