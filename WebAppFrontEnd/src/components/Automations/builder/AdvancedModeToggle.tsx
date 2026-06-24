"use client";

import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { useTranslations } from "next-intl";
import React from "react";

export { AdvancedModeToggle };

const AdvancedModeToggle: React.FC<{
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  className?: string;
}> = ({ enabled, onChange, className }) => {
  const t = useTranslations();

  return (
    <div
      className={cn(
        "rounded-lg border border-slate-300 bg-slate-50 p-4 dark:border-slate-600 dark:bg-slate-800/40",
        className,
      )}
    >
      <label className="flex w-fit cursor-pointer items-center gap-2">
        <Switch checked={enabled} onCheckedChange={onChange} />
        <span className="text-sm text-slate-600 dark:text-slate-300">
          {t("enableAdvancedMode")}
        </span>
      </label>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {t("advancedOptionsDescription")}
      </p>
    </div>
  );
};
