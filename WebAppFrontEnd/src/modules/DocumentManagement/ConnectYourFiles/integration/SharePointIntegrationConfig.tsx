"use client";

import { MicrosoftSiteDriveCell } from "@/app/[org]/(home)/projects/(actions)/connect-projects/_components/microsoft-integration-cell";
import { useTranslations } from "next-intl";

export type SharePointIntegrationConfigProps = {
  orgId: string;
  projectId: string;
};

export function SharePointIntegrationConfig({
  orgId,
  projectId,
}: SharePointIntegrationConfigProps) {
  const t = useTranslations("fileManager");
  const tInt = useTranslations("integrations");

  return (
    <div className="space-y-2 py-2">
      <p className="text-muted-foreground text-sm">
        {t("linkProjectToContinue", { source: tInt("microsoft.name") })}
      </p>
      <MicrosoftSiteDriveCell orgId={orgId} projectId={projectId} />
    </div>
  );
}
