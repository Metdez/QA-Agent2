"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { ComponentType } from "react";
import { IntegrationState } from "../../modules/autodesk/hooks/use-autodesk-integration-state";

export { IntegrationItem };
export type { IntegrationItemProps };

interface IntegrationItemProps {
  name: string;
  Icon: ComponentType<{ className?: string }>;
  state: IntegrationState | undefined;
}

const stateToColorMap = {
  red: "bg-red-500",
  green: "bg-green-500",
  noColor: "",
};

function IntegrationItem({ name, Icon, state }: IntegrationItemProps) {
  const t = useTranslations("integrationsStatus");

  return (
    <div
      className={cn(
        "flex w-full items-center gap-2 px-4 py-1 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-slate-200 dark:hover:text-black",
        state?.status === "green" || state?.status === "red"
          ? "cursor-pointer"
          : "cursor-not-allowed",
      )}
    >
      <div className="relative">
        <Icon className="" />
      </div>
      <div
        className={cn(
          "flex flex-col",
          state?.messageKey ? "text-red-600" : "",
          (!state || state?.status === "noColor") &&
            "pointer-events-none opacity-50",
        )}
        onClick={state?.status === "noColor" ? undefined : state?.action}
      >
        <div className="flex items-center gap-2">
          <span>{name} </span>
          <div
            className={cn(
              "size-3 rounded-full",
              state ? stateToColorMap[state.status] : stateToColorMap.noColor,
            )}
          />
        </div>

        {state?.messageKey && (
          <span className="text-xs">{t(state.messageKey)}</span>
        )}
      </div>
    </div>
  );
}
