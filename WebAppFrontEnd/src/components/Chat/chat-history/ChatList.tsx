import { SessionIndexItem } from "@/components/Layout/Chat/ProjectChat";
import { Label } from "@/components/ui/label";
import { StyledCheckbox } from "@/components/shared/styled-checkbox";
import { formatDate } from "@/utils/format-date";
import { useFormatter, useTranslations } from "next-intl";
import { ChatItem } from "./ChatItem";

interface ChatListProps {
  org: string;
  project: string;
  sessions: SessionIndexItem[];
  selectedSessions: SessionIndexItem[];
  setSelectedSessions: React.Dispatch<React.SetStateAction<SessionIndexItem[]>>;
}

const getSessionDate = (session: SessionIndexItem) =>
  session.latestMessageDate ?? session.createdAt;

const groupSessionsByDate = (
  sessions: SessionIndexItem[],
  formatDate: (dateString: string) => string,
) => {
  const sortedSessions = [...sessions].sort((a, b) =>
    getSessionDate(b).localeCompare(getSessionDate(a)),
  );

  // Group by formatted date string using Map to maintain insertion order
  const groupedSessions = new Map<string, SessionIndexItem[]>();

  sortedSessions.forEach((session) => {
    const dateString = getSessionDate(session);
    const formattedDate = formatDate(dateString);

    const thisDateSessions = groupedSessions.get(formattedDate);
    if (thisDateSessions) thisDateSessions.push(session);
    else groupedSessions.set(formattedDate, [session]);
  });

  return groupedSessions;
};

export function ChatList({
  org,
  project,
  sessions,
  selectedSessions,
  setSelectedSessions,
}: ChatListProps) {
  const t = useTranslations();
  const format = useFormatter();

  const isAllSelected =
    selectedSessions.length === sessions.length && sessions.length > 0;

  const handleMasterCheckboxChange = (checked: boolean) => {
    if (checked) {
      setSelectedSessions(sessions);
    } else {
      setSelectedSessions([]);
    }
  };

  const handleCheckboxChange = (
    session: SessionIndexItem,
    checked: boolean,
  ) => {
    setSelectedSessions((current: SessionIndexItem[]) => {
      if (checked) return [...current, session];
      return current.filter((s) => s.id !== session.id);
    });
  };

  const formatDateString = (dateString: string) =>
    formatDate({ dateString, t, format });

  const sessionsByDate = groupSessionsByDate(sessions, formatDateString);

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto rounded-xl py-10 pr-14 pl-4">
      {sessions.length !== 0 && (
        <div className="mb-4 flex items-center">
          <Label className="ml-6 flex cursor-pointer items-center">
            <StyledCheckbox
              checked={isAllSelected}
              onCheckedChange={handleMasterCheckboxChange}
            />
            <span className="text-muted-foreground text-sm">
              {t("selectAll")}
            </span>
          </Label>
        </div>
      )}

      {Array.from(sessionsByDate.entries()).map(([formattedDate, sessions]) => (
        <div key={formattedDate}>
          <p className="text-muted-foreground mb-2 ml-6 text-sm">
            {formattedDate}
          </p>
          {sessions.map((session) => (
            <ChatItem
              key={session.id}
              org={org}
              project={project}
              session={session}
              isSelected={selectedSessions.some((s) => s.id === session.id)}
              onCheckboxChange={handleCheckboxChange}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
