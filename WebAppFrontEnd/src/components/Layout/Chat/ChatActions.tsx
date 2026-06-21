"use client";

import { cn } from "@/lib/utils";
import {
  EllipsisVertical,
  PencilIcon,
  StarIcon,
  TrashIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useToggleChatSessionStar } from "../../Chat/projectChat/use-chat-session";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { SidebarMenuAction, useSidebar } from "../../ui/sidebar";
import { SessionIndexItem } from "./ProjectChat";

export { ChatActions };

type ChatSessionMenuProps = {
  orgId: string;
  projectId: string;
  session: SessionIndexItem;
  onRename: () => void;
  onDelete: () => void;
};

function ChatActions({
  orgId,
  projectId,
  session,
  onRename,
  onDelete,
}: ChatSessionMenuProps) {
  const t = useTranslations();
  const { isMobile } = useSidebar();
  const { mutate: toggleStarred } = useToggleChatSessionStar(orgId, projectId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuAction
          showOnHover
          className="data-[state=open]:bg-accent rounded-sm"
        >
          <EllipsisVertical />
          <span className="sr-only">More</span>
        </SidebarMenuAction>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="rounded-lg"
        side={isMobile ? "bottom" : "right"}
        align={isMobile ? "end" : "start"}
      >
        <DropdownMenuItem
          onClick={(e: React.MouseEvent<HTMLDivElement>) => {
            e.preventDefault();
            e.stopPropagation();
            toggleStarred({
              sessionId: session.id,
              isStarred: !session.isStarred,
            });
          }}
        >
          <StarIcon
            className={cn({
              "fill-yellow-400 text-yellow-400": session.isStarred,
              "text-gray-400": !session.isStarred,
            })}
          />
          <span>
            {session.isStarred ? t("removeFromStarred") : t("addToStarred")}
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onRename}>
          <PencilIcon />
          <span>{t("rename")}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <TrashIcon />
          <span>{t("delete")}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
