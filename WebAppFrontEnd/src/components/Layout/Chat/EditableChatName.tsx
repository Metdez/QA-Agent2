"use client";

import { useRenameChatSession } from "@/components/Chat/projectChat/use-chat-session";
import { LucideIcon } from "lucide-react";
import { useState } from "react";
import { EditableText } from "../EditableText";

export interface EditableChatNameProps {
  Icon: LucideIcon;
  session: {
    id: string;
    name: string | null;
  };
  org: string;
  project: string;
  onEditComplete: () => void;
}

export const EditableChatName = ({
  Icon,
  session,
  org,
  project,
  onEditComplete,
}: EditableChatNameProps) => {
  const [value, setValue] = useState(session.name ?? "Untitled");

  const { mutate: renameSession } = useRenameChatSession(org, project);

  const handleSave = () => {
    if (value.trim() === "") return;

    renameSession(
      { sessionId: session.id, name: value.trim() },
      {
        onSuccess: () => onEditComplete(),
        onError: (error: unknown) =>
          console.error("Failed to save chat name", error),
      },
    );
  };

  return (
    <div className="relative group w-full flex items-center space-x-2 px-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-[#404040] rounded-lg transition-colors">
      <Icon className="w-4 h-4 flex-shrink-0" />
      <EditableText
        value={value}
        setValue={setValue}
        handleSave={handleSave}
        onEditComplete={onEditComplete}
      />
    </div>
  );
};
