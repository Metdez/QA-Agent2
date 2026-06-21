"use client";

import { AutodeskLogo } from "@/components/icons/AutodeskLogo";
import { ProcoreLogo } from "@/components/icons/ProcoreLogo";
import { SharepointLogo } from "@/components/icons/SharepointLogo";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import type { SourceCardConfig, SourceId } from "../types";
import { SOURCE_IDS, SOURCE_INTEGRATION_NAME_KEYS } from "../types";

const SOURCE_CARD_LOGOS: Record<
  SourceId,
  React.ComponentType<{ className?: string }>
> = {
  autodesk: AutodeskLogo,
  sharepoint: SharepointLogo,
  procore: ProcoreLogo,
};

export type SelectSourceStepProps = {
  onSelect: (source: SourceId) => void;
  configBySource: Record<SourceId, SourceCardConfig>;
};

export function SelectSourceStep({
  onSelect,
  configBySource,
}: SelectSourceStepProps) {
  const t = useTranslations("fileManager");
  const tInt = useTranslations("integrations");

  return (
    <>
      <p className="text-muted-foreground text-sm mb-2">{t("chooseSource")}</p>
      <div className="grid grid-cols-2 gap-3">
        {SOURCE_IDS.map((sourceId) => {
          const Logo = SOURCE_CARD_LOGOS[sourceId];
          const nameKey = SOURCE_INTEGRATION_NAME_KEYS[sourceId];
          const { hasIntegration, disabled, hasSession } =
            configBySource[sourceId];

          const isDisabled =
            disabled === true || !hasSession || !hasIntegration;

          const isComingSoon = disabled === true;
          return (
            <button
              key={sourceId}
              type="button"
              disabled={isDisabled}
              onClick={() => !isDisabled && onSelect(sourceId)}
              className={cn(
                "flex flex-col items-center justify-center gap-3 rounded-lg border-2 p-6 transition-colors",
                isDisabled
                  ? "cursor-not-allowed border-muted bg-muted/20 opacity-60"
                  : "border-primary/30 bg-muted/30 hover:border-primary hover:bg-muted/50 cursor-pointer",
              )}
            >
              <Logo className="size-12 shrink-0" />
              <span className="font-medium text-center text-sm">
                {tInt(nameKey)}
              </span>
              {isComingSoon && (
                <span className="text-muted-foreground text-xs text-center">
                  {tInt("comingSoon")}
                </span>
              )}
              {!hasSession && !isComingSoon && (
                <span className="text-muted-foreground text-xs text-center">
                  {t("noSessionToSelectSource")}
                </span>
              )}
              {!hasIntegration && !isComingSoon && hasSession && (
                <span className="text-muted-foreground text-xs text-center">
                  {t("noIntegrationConnected")}
                </span>
              )}
              {!disabled && hasSession && hasIntegration && (
                <span className="text-muted-foreground text-xs text-center">
                  {t("accessYourFiles")}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
