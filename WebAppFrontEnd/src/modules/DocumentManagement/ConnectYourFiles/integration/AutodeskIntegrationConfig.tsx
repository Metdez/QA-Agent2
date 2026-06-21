"use client";

import { AutodeskConnectionCell } from "@/app/[org]/(home)/projects/(actions)/connect-projects/_components/autodesk-connection-cell";
import type { AccProject } from "@/modules/autodesk/types";
import { useTranslations } from "next-intl";

export type AutodeskIntegrationConfigProps = {
  orgId: string;
  projectId: string;
  accProjects: AccProject[];
  linkedAutodeskProjectIds: Set<string>;
};

export function AutodeskIntegrationConfig({
  orgId,
  projectId,
  accProjects,
  linkedAutodeskProjectIds,
}: AutodeskIntegrationConfigProps) {
  const t = useTranslations("fileManager");
  const tInt = useTranslations("integrations");

  return (
    <div className="space-y-2 py-2">
      <p className="text-muted-foreground text-sm">
        {t("linkProjectToContinue", { source: tInt("autodesk.name") })}
      </p>
      <AutodeskConnectionCell
        orgId={orgId}
        projectId={projectId}
        accProjects={accProjects}
        linkedAutodeskProjectIds={linkedAutodeskProjectIds}
      />
    </div>
  );
}
