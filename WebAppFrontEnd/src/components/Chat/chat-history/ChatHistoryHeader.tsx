import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

const ChatHistoryHeader: React.FC<{
  orgId: string;
  projectId: string;
}> = ({ orgId, projectId }) => {
  const t = useTranslations();
  return (
    <div className="flex justify-between items-center mb-4">
      <h1 className="text-2xl font-bold">{t("sidebar.chatHistory")}</h1>
      <Button>
        <Link
          href={`/${orgId}/${projectId}/ProjectChat`}
          className="flex items-center"
        >
          <Plus className="mr-2 h-5 w-5" /> {t("newChat")}
        </Link>
      </Button>
    </div>
  );
};

export default ChatHistoryHeader;
