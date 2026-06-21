"use client";

import { SessionIndexItem } from "@/components/Layout/Chat/ProjectChat";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslations } from "next-intl";
import { useDeleteChatSessions } from "../projectChat/use-chat-session";

interface DeleteMultipleSessionsModalProps {
  orgId: string;
  projectId: string;
  sessions: SessionIndexItem[];
  open: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}

export default function DeleteMultipleSessionsModal({
  orgId,
  projectId,
  sessions,
  open,
  onClose,
  onDeleted,
}: DeleteMultipleSessionsModalProps) {
  const t = useTranslations();
  const { mutate: deleteChatSessions } = useDeleteChatSessions(
    orgId,
    projectId,
  );

  const handleDelete = () => {
    deleteChatSessions(
      { sessionIds: sessions.map((s) => s.id) },
      {
        onSuccess: () => {
          onDeleted?.();
          onClose();
        },
      },
    );
  };

  if (!sessions.length) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm w-full">
        <DialogHeader>
          <DialogTitle>{t("deleteChatsTitle")}</DialogTitle>
          <DialogDescription>{t("deleteChatsConfirmation")}</DialogDescription>
        </DialogHeader>
        <p className="mb-6 text-gray-700 dark:text-gray-300 text-center">
          {sessions.map((s) => s.name).join(", ")}
        </p>
        <DialogFooter className="flex justify-end space-x-4">
          <Button variant="outline" onClick={onClose}>
            {t("deleteChatSessionCancel")}
          </Button>
          <Button variant="destructive" onClick={handleDelete}>
            {t("delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
