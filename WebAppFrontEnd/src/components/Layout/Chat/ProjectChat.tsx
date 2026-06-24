"use client";

import { ListSessionsResponse } from "@/app/api/orgs/[orgId]/projects/[projectId]/chats/route";
import { buildProjectUrl } from "@/lib/navigation";

import { useChatSessions } from "@/components/Chat/projectChat/use-chat-session";
import { ArrowRightIcon, MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { SidebarMenuSubButton, SidebarMenuSubItem } from "../../ui/sidebar";
import { ChatActions } from "./ChatActions";
import { ChatSidebarItem } from "./ChatSidebarItem";
import DeleteSessionModal from "./DeleteSessionModal";
import { EditableChatName } from "./EditableChatName";

export { Chats };
export type { SessionIndexItem };

type SessionIndexItem = ListSessionsResponse["sessions"][number];

const getSessionDate = (session: SessionIndexItem) =>
  session.latestMessageDate ?? session.createdAt;

const NUMBER_OF_SESSIONS_TO_SHOW = 3;

const Chats: React.FC<{
  orgId: string;
  projectId: string;
}> = ({ orgId, projectId }) => {
  const { data: sessions = [] } = useChatSessions(orgId, projectId);
  const t = useTranslations();

  const [deleteModalSession, setDeleteModalSession] = useState<
    SessionIndexItem | undefined
  >();
  const [editingChatSessionId, setEditingChatSessionId] = useState<
    string | null
  >(null);

  const sortedSessions = sessions.sort(
    (a: SessionIndexItem, b: SessionIndexItem) =>
      getSessionDate(b).localeCompare(getSessionDate(a)),
  );

  return (
    <div className="space-y-1">
      {sortedSessions
        .slice(0, NUMBER_OF_SESSIONS_TO_SHOW)
        .map((session: SessionIndexItem) =>
          editingChatSessionId === session.id ? (
            <EditableChatName
              key={session.id}
              Icon={MessageSquare}
              session={session}
              org={orgId}
              project={projectId}
              onEditComplete={() => {
                setEditingChatSessionId(null);
              }}
            />
          ) : (
            <ChatSidebarItem
              key={session.id}
              name={session.name}
              Icon={MessageSquare}
              url={buildProjectUrl({
                orgId,
                projectId,
                path: `/ProjectChat/${session.id}`,
              })}
              action={
                <ChatActions
                  orgId={orgId}
                  projectId={projectId}
                  session={session}
                  onRename={() => setEditingChatSessionId(session.id)}
                  onDelete={() => setDeleteModalSession(session)}
                />
              }
            />
          ),
        )}

      {sortedSessions.length > NUMBER_OF_SESSIONS_TO_SHOW && (
        <SidebarMenuSubItem>
          <SidebarMenuSubButton asChild>
            <Link
              href={buildProjectUrl({
                orgId,
                projectId,
                path: `/ChatHistory`,
              })}
            >
              <span> {t("viewAll")}</span>
              <ArrowRightIcon className="" />
            </Link>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      )}

      <DeleteSessionModal
        org={orgId}
        project={projectId}
        session={deleteModalSession}
        open={!!deleteModalSession}
        onClose={() => setDeleteModalSession(undefined)}
      />
    </div>
  );
};
