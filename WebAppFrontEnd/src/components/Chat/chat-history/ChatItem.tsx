import DeleteSessionModal from "@/components/Layout/Chat/DeleteSessionModal";
import { SessionIndexItem } from "@/components/Layout/Chat/ProjectChat";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StyledCheckbox } from "@/components/shared/styled-checkbox";
import { cn } from "@/lib/utils";
import { StarIcon, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useToggleChatSessionStar } from "../projectChat/use-chat-session";
import LatestMessageTime from "./LatestMessageTime";

interface ChatItemProps {
  org: string;
  project: string;
  session: SessionIndexItem;
  isSelected: boolean;
  onCheckboxChange: (session: SessionIndexItem, checked: boolean) => void;
}

export function ChatItem({
  org,
  project,
  session,
  isSelected,
  onCheckboxChange,
}: ChatItemProps) {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const { mutate: toggleStarred } = useToggleChatSessionStar(
    decodeURIComponent(org),
    project,
  );

  return (
    <>
      <div className="group flex items-center mb-4 gap-2">
        <div
          className={cn("flex items-center transition-opacity duration-300", {
            "opacity-100": isSelected,
            "opacity-0 group-hover:opacity-100": !isSelected,
          })}
        >
          <StyledCheckbox
            checked={isSelected}
            onCheckedChange={(checked) => onCheckboxChange(session, !!checked)}
          />
        </div>
        <Link
          href={`/${org}/${project}/ProjectChat/${session.id}`}
          className="flex-1"
          tabIndex={-1}
        >
          <Card className="relative bg-muted cursor-pointer" tabIndex={0}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <StarIcon
                    className={cn("cursor-pointer h-5 w-5", {
                      "fill-yellow-400 text-yellow-400": session.isStarred,
                      "text-gray-400": !session.isStarred,
                    })}
                    onClick={(e: React.MouseEvent<SVGSVGElement>) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleStarred({
                        sessionId: session.id,
                        isStarred: !session.isStarred,
                      });
                    }}
                  />

                  <span className="align-middle leading-none mt-1">
                    {session.name}
                  </span>
                </div>
              </CardTitle>
              <CardDescription>
                <LatestMessageTime chatIndexItem={session} />
              </CardDescription>
            </CardHeader>
            <Trash2
              className="absolute top-1/2 right-10 -translate-y-1/2 cursor-pointer h-5 w-5 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              onClick={(e: React.MouseEvent<SVGSVGElement>) => {
                e.preventDefault();
                setShowDeleteModal(true);
              }}
            />
          </Card>
        </Link>
      </div>

      {showDeleteModal && (
        <DeleteSessionModal
          org={decodeURIComponent(org)}
          project={project}
          session={session}
          open={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
        />
      )}
    </>
  );
}
