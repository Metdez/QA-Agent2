import { BranchHoverCard } from "@/components/BranchHoverCard/BranchHoverCard";
import { SourceItem } from "@/components/BranchHoverCard/SourceItem";
import type { DocumentSource } from "@/modules/document/DocumentTree/types";
import { Loader2 } from "lucide-react";

export type OriginBadgeProps = {
  origins: DocumentSource[];
  labelsLoading: boolean;
};

export function OriginBadge({ origins, labelsLoading }: OriginBadgeProps) {
  if (origins.length === 0) return null;

  return (
    <BranchHoverCard
      openDelay={100}
      triggerClassName="text-black dark:text-white"
    >
      {labelsLoading && <Loader2 className="size-3 animate-spin" />}
      {origins.map((source) => (
        <SourceItem
          key={`${source.kind}-${source.integrationId ?? "local"}`}
          source={source}
        />
      ))}
    </BranchHoverCard>
  );
}
