import { useDeleteChatSession } from "@/components/Chat/projectChat/use-chat-session";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslations } from "next-intl";
import { SessionIndexItem } from "./ProjectChat";

interface DeleteSessionModalProps {
  org: string;
  project: string;
  session: SessionIndexItem | undefined;
  open: boolean;
  onClose: () => void;
}

export default function DeleteSessionModal({
  session,
  org,
  project,
  open,
  onClose,
}: DeleteSessionModalProps) {
  const t = useTranslations();

  const { mutate: deleteChatSession } = useDeleteChatSession(org, project);

  const handleDelete = async () => {
    if (session) deleteChatSession({ sessionId: session.id });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm w-full">
        <DialogHeader>
          <DialogTitle>{t("deleteChatSessionTitle")}</DialogTitle>
          <DialogDescription>
            {t("deleteChatSessionConfirmation")}
          </DialogDescription>
        </DialogHeader>
        <p className="mb-6 text-gray-700 dark:text-gray-300 text-center">
          &ldquo;{session?.name}&rdquo;
        </p>
        <DialogFooter className="flex justify-end space-x-4">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#404040] rounded-lg"
            type="button"
          >
            {t("deleteChatSessionCancel")}
          </button>
          <button
            onClick={handleDelete}
            className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-lg"
            type="button"
          >
            {t("delete")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
