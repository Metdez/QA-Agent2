"use client";

import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

export { BackButton };

type BackButtonProps = {
  href: string;
  className?: string;
};

const BackButton: React.FC<BackButtonProps> = ({ href, className }) => {
  const t = useTranslations();
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => router.push(href)}
      className={cn(
        "inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover",
        className,
      )}
    >
      <ArrowLeftIcon className="h-4 w-4" />
      {t("returnToMainPage")}
    </button>
  );
};
