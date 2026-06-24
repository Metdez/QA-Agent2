"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { ModalFileTree } from "../components/ModalFileTree";
import type { SourceFilesConfig, SourceId } from "../types";
import { SOURCE_INTEGRATION_NAME_KEYS } from "../types";

export type SelectFilesStepProps = {
  source: SourceId;
  onBack: () => void;
  configBySource: Record<SourceId, SourceFilesConfig>;
};

export function SelectFilesStep({
  source,
  onBack,
  configBySource,
}: SelectFilesStepProps) {
  const t = useTranslations("fileManager");
  const tInt = useTranslations("integrations");
  const config = configBySource[source];
  const sourceName = tInt(SOURCE_INTEGRATION_NAME_KEYS[source]);
  const hasFiles = config.files !== undefined && config.files.length > 0;
  const files = hasFiles ? config.files : undefined;

  return (
    <>
      <div className="flex items-center justify-between gap-2 mb-1 -ml-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-fit"
          onClick={onBack}
        >
          <ChevronLeft className="size-4 mr-1" />
          {t("back")}
        </Button>
      </div>
      {config.hasIntegration && !config.loading && !config.error && (
        <p className="text-muted-foreground text-sm mb-2">
          {t("selectFilesFrom", { source: sourceName })}
        </p>
      )}
      {!config.hasIntegration && (
        <p className="text-muted-foreground text-sm py-2">
          {t("noIntegrationConnected")}
        </p>
      )}
      {config.hasIntegration && config.error && (
        <p className="text-destructive text-sm py-2">
          {t("sessionExpiredReconnect")}
        </p>
      )}
      {config.hasIntegration && config.loading && (
        <div className="flex items-center gap-2 py-4">
          <Loader2 className="size-4 animate-spin" />
          <span className="text-sm text-muted-foreground">
            {t("loadingYourSourceFiles", { source: sourceName })}
          </span>
        </div>
      )}
      {config.hasIntegration &&
        !config.error &&
        !config.loading &&
        config.selectedKeys.length > 0 && (
          <p className="text-sm font-medium text-muted-foreground mb-1">
            {t("selectedCountFiles", { count: config.selectedKeys.length })}
          </p>
        )}
      {config.hasIntegration && !config.error && !config.loading && files && (
        <ModalFileTree
          files={files}
          selectedKeys={config.selectedKeys}
          onSelectionChange={config.onSelectionChange}
        />
      )}
      {config.hasIntegration &&
        !config.error &&
        !config.loading &&
        !hasFiles && (
          <p className="text-muted-foreground text-sm py-4 rounded-md border border-dashed">
            {t("noFilesInSource")}
          </p>
        )}
    </>
  );
}
