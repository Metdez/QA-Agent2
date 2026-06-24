import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";

interface StarredToggleProps {
  isShowStarred: boolean;
  setIsShowStarred: (val: boolean) => void;
}

export function StarredToggle({
  isShowStarred,
  setIsShowStarred,
}: StarredToggleProps) {
  const t = useTranslations();
  return (
    <Button
      className="flex gap-2"
      variant="outline"
      onClick={() => setIsShowStarred(!isShowStarred)}
    >
      <Star
        className={cn("h-5 w-5 transition-colors duration-100", {
          "fill-yellow-400 text-yellow-400": isShowStarred,
          "text-gray-400": !isShowStarred,
        })}
      />
      {t("starred")}
    </Button>
  );
}
