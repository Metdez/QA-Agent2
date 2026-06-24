"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

function GoBackButton({
  className,
  href,
  replace = true,
}: {
  className?: string;
  href?: string;
  replace?: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();

  const handleClick = () => {
    if (href) {
      if (replace) router.replace(href);
      else router.push(href);
      return;
    }
    router.back();
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="lg"
      onClick={handleClick}
      className={className}
    >
      <ChevronLeft />
      <span>{t("back")}</span>
    </Button>
  );
}

export default GoBackButton;
