"use client";

import { useChatSessions } from "@/components/Chat/projectChat/use-chat-session";
import { SessionIndexItem } from "@/components/Layout/Chat/ProjectChat";
import { useParams } from "next/navigation";
import { useState } from "react";
import ChatHistoryHeader from "../../../../components/Chat/chat-history/ChatHistoryHeader";
import { ChatList } from "../../../../components/Chat/chat-history/ChatList";
import { ChatSearch } from "../../../../components/Chat/chat-history/ChatSearch";
import { SelectionActions } from "../../../../components/Chat/chat-history/SelectionAction";
import { StarredToggle } from "../../../../components/Chat/chat-history/StarredToggle";

export default function ChatHistory() {
  const { org, project } = useParams<{ org: string; project: string }>();
  const [isShowStarred, setIsShowStarred] = useState(false);
  const [selectedSessions, setSelectedSessions] = useState<SessionIndexItem[]>(
    [],
  );
  const [searchTerm, setSearchTerm] = useState("");

  const { data: sessions = [] } = useChatSessions(org, project);

  const filteredSessions = sessions.filter(
    (s: SessionIndexItem) =>
      (!isShowStarred || s.isStarred) &&
      s.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <>
      <ChatHistoryHeader orgId={org} projectId={project} />

      <ChatSearch
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        total={sessions.length}
      />

      <div className="mb-4 md:flex items-center justify-between">
        <StarredToggle
          isShowStarred={isShowStarred}
          setIsShowStarred={setIsShowStarred}
        />
        {selectedSessions.length > 0 && (
          <SelectionActions
            selectedSessions={selectedSessions}
            onSelectionClear={() => setSelectedSessions([])}
          />
        )}
      </div>

      <ChatList
        org={org}
        project={project}
        sessions={filteredSessions}
        selectedSessions={selectedSessions}
        setSelectedSessions={setSelectedSessions}
      />
    </>
  );
}
