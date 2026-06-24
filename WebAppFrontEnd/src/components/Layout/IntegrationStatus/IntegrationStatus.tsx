"use client";

import { ProcoreLogo } from "@/components/icons/ProcoreLogo";
import { SharepointLogo } from "@/components/icons/SharepointLogo";
import { Project } from "@/db";
import { AutodeskSession } from "@/modules/autodesk/tokens/tokens-expiration";
import { useMicrosoftIntegrationState } from "@/modules/microsoft/hooks/use-microsoft-integration-state";
import { MicrosoftSession } from "@/modules/microsoft/tokens/tokens";
import { naturalSort } from "@/utils/natural-compare";
import { useAutodeskIntegrationState } from "../../../modules/autodesk/hooks/use-autodesk-integration-state";
import { BranchHoverCard } from "../../BranchHoverCard/BranchHoverCard";
import {
  IntegrationItem,
  IntegrationItemProps,
} from "../../BranchHoverCard/IntegrationItem";
import { AutodeskLogo } from "../../icons/AutodeskLogo";

export { IntegrationStatus };

interface IntegrationStatusProps {
  project?: Project;
  autodeskSession?: AutodeskSession;
  microsoftSession?: MicrosoftSession;
}

function IntegrationStatus({
  project,
  autodeskSession,
  microsoftSession,
}: IntegrationStatusProps) {
  const autodeskState = useAutodeskIntegrationState(project, autodeskSession);
  const microsoftSate = useMicrosoftIntegrationState(
    project?.id,
    project?.orgId,
    microsoftSession,
  );

  const integrations: IntegrationItemProps[] = [
    {
      name: "Autodesk",
      Icon: AutodeskLogo,
      state: autodeskState,
    },
    {
      name: "Sharepoint",
      Icon: SharepointLogo,
      state: microsoftSate,
    },
    {
      name: "Procore",
      Icon: ProcoreLogo,
      state: undefined,
    },
  ];

  function getOverallIntegrationStatus(): "bg-red-500" | "bg-green-500" | null {
    const colors = integrations.map((i) => i.state?.status || "noColor");
    if (colors.every((c) => c === "noColor")) return null;
    if (colors.includes("red")) return "bg-red-500";
    if (colors.includes("green")) return "bg-green-500";
    return null;
  }

  return (
    <BranchHoverCard
      openDelay={100}
      statusDotClassName={getOverallIntegrationStatus() ?? undefined}
      triggerClassName="text-white hover:text-white dark:hover:text-white hover:bg-accent/50"
    >
      {integrations
        .sort((a, b) => {
          const order = (s: string | undefined) =>
            s === "green" ? 0 : s === "red" ? 1 : 2;
          const pa = order(a.state?.status);
          const pb = order(b.state?.status);
          if (pa !== pb) return pa - pb;
          return naturalSort(a.name, b.name);
        })
        .map((integration) => (
          <IntegrationItem
            key={integration.name}
            name={integration.name}
            Icon={integration.Icon}
            state={integration.state}
          />
        ))}
    </BranchHoverCard>
  );
}
