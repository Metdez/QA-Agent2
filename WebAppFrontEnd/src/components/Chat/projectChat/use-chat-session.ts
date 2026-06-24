import {
  deleteSession,
  deleteSessions,
  listSessions,
  updateSession,
} from "@/app/api/orgs/[orgId]/projects/[projectId]/chats/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const useChatSessions = (orgId: string, projectId: string) => {
  return useQuery({
    queryKey: ["chatSession", orgId, projectId],
    queryFn: () => listSessions(orgId, projectId),
    enabled: !!orgId && !!projectId,
    gcTime: 10 * 60 * 1000,
    select: (data) => data.sessions,
  });
};

export const useRenameChatSession = (orgId: string, projectId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sessionId, name }: { sessionId: string; name: string }) =>
      updateSession(orgId, projectId, sessionId, { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["chatSession", orgId, projectId],
      });
    },
  });
};

export const useToggleChatSessionStar = (orgId: string, projectId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sessionId,
      isStarred,
    }: {
      sessionId: string;
      isStarred: boolean;
    }) => updateSession(orgId, projectId, sessionId, { isStarred }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["chatSession", orgId, projectId],
      });
    },
  });
};

export const useDeleteChatSession = (orgId: string, projectId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sessionId }: { sessionId: string }) =>
      deleteSession(orgId, projectId, sessionId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["chatSession", orgId, projectId],
      });
    },
  });
};

export const useDeleteChatSessions = (orgId: string, projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionIds }: { sessionIds: string[] }) =>
      deleteSessions(orgId, projectId, sessionIds),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["chatSession", orgId, projectId],
      });
    },
  });
};
