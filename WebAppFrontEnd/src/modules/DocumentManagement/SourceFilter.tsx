import { AutodeskLogo } from "@/components/icons/AutodeskLogo";
import { EnlayeLogo } from "@/components/icons/EnlayeLogo";
import { SharepointLogo } from "@/components/icons/SharepointLogo";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslations } from "next-intl";
import React, { useMemo } from "react";
import { SourceKind } from "../document/DocumentTree/types";

export { SourceFilter };

const sources: Record<
  SourceKind | "ALL",
  { label?: string; logo?: React.ComponentType<{ className?: string }> }
> = {
  [SourceKind.ENLAYE]: {
    label: "Enlaye",
    logo: EnlayeLogo,
  },
  [SourceKind.AUTODESK]: {
    label: "Autodesk",
    logo: AutodeskLogo,
  },
  [SourceKind.MICROSOFT]: {
    label: "Sharepoint",
    logo: SharepointLogo,
  },
  ALL: {
    logo: undefined,
  },
};

const SourceBadge: React.FC<{
  source: SourceKind | "ALL";
  allSourcesLabel: string;
}> = ({ source, allSourcesLabel }) => {
  const Logo = sources[source].logo;
  const label = source === "ALL" ? allSourcesLabel : sources[source].label;

  return (
    <div className="flex items-center gap-2">
      {Logo && (
        <div className="inline-flex items-center justify-center rounded-full border border-border bg-background p-0.5">
          <Logo className="size-5 text-inherit" />
        </div>
      )}
      <span>{label}</span>
    </div>
  );
};

export type ProjectIntegrations = {
  autodesk?: boolean;
  microsoft?: boolean;
};

const SourceFilter: React.FC<{
  source: SourceKind | undefined;
  setSource: (value: SourceKind | undefined) => void;
  projectIntegrations?: ProjectIntegrations;
}> = ({ source, setSource, projectIntegrations = {} }) => {
  const t = useTranslations();
  const allSourcesLabel = t("fileManager.allSources");
  const currentSource = source ?? "ALL";
  const hasAutodeskIntegration = projectIntegrations.autodesk ?? false;
  const hasMicrosoftIntegration = projectIntegrations.microsoft ?? false;

  const visibleSourceKeys = useMemo(() => {
    const keys: (SourceKind | "ALL")[] = ["ALL", SourceKind.ENLAYE];
    if (hasAutodeskIntegration) keys.push(SourceKind.AUTODESK);
    if (hasMicrosoftIntegration) keys.push(SourceKind.MICROSOFT);
    return keys;
  }, [hasAutodeskIntegration, hasMicrosoftIntegration]);

  const effectiveValue = useMemo(() => {
    return visibleSourceKeys.includes(currentSource) ? currentSource : "ALL";
  }, [currentSource, visibleSourceKeys]);

  return (
    <Select
      value={effectiveValue}
      onValueChange={(value: SourceKind | "ALL") =>
        setSource(value === "ALL" ? undefined : value)
      }
    >
      <SelectTrigger
        className="w-40 cursor-pointer border-gray-500 bg-card shadow-xs"
        aria-label={t("status")}
      >
        <SelectValue>
          <SourceBadge
            source={effectiveValue}
            allSourcesLabel={allSourcesLabel}
          />
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {visibleSourceKeys.sort().map((s) => (
          <SelectItem key={s} value={s} className="cursor-pointer">
            <SourceBadge source={s} allSourcesLabel={allSourcesLabel} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
