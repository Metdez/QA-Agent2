import { cn } from "@/lib/utils";
import { Bookmark } from "lucide-react";
import { useTranslations } from "next-intl";

export { ViewSourcesButton };

const ViewSourcesButton = ({
  onClick,
  active,
}: {
  onClick: () => void;
  active?: boolean;
}) => {
  const t = useTranslations();
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex cursor-pointer items-center gap-1 rounded-full border-2 border-transparent bg-slate-100 px-3 py-1 text-xs text-slate-700 transition-all duration-300 hover:bg-slate-200 dark:bg-[#363636] dark:text-gray-200 dark:hover:bg-[#404040]",
        active && "border-[#0076BA]",
      )}
    >
      <Bookmark className="h-4 w-4" aria-hidden="true" />
      <span className="hidden md:inline">{t("viewSources")}</span>
    </button>
  );
};
