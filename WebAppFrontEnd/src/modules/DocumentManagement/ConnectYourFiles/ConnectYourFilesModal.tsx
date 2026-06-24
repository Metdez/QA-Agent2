"use client";

import { importAutodeskFiles } from "@/app/api/orgs/[orgId]/projects/[projectId]/document/autodesk/api";
import { importMicrosoftFiles } from "@/app/api/orgs/[orgId]/projects/[projectId]/document/microsoft/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAnalytics } from "@/hooks/use-analytics";
import { useAutodeskFiles } from "@/modules/autodesk/hooks/use-autodesk-files";
import { useAutodeskIntegration } from "@/modules/autodesk/hooks/use-autodesk-integrations";
import { useMicrosoftFiles } from "@/modules/microsoft/hooks/use-microsoft-files";
import { useMicrosoftIntegrations } from "@/modules/microsoft/hooks/use-microsoft-integrations";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { SelectDestinationStep } from "./steps/SelectDestinationStep";
import { SelectFilesStep } from "./steps/SelectFilesStep";
import { SelectSourceStep } from "./steps/SelectSourceStep";
import type {
  ConnectYourFilesModalProps,
  SourceCardConfig,
  SourceChoice,
  SourceFilesConfig,
  SourceId,
} from "./types";

export function ConnectYourFilesModal({
  open,
  onOpenChange,
  org,
  project,
  userSessions = {},
}: ConnectYourFilesModalProps) {
  const hasAutodeskSession = userSessions.autodesk ?? false;
  const hasMicrosoftSession = userSessions.microsoft ?? false;
  const t = useTranslations("fileManager");
  const tInt = useTranslations("integrations");

  const [sourceChoice, setSourceChoice] = useState<SourceChoice>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [step, setStep] = useState<
    "select-source" | "select-files" | "select-destination"
  >("select-source");
  const [destinationPath, setDestinationPath] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const { trackCoreFeatureEvent } = useAnalytics();
  const queryClient = useQueryClient();

  const { data: autodeskIntegration } = useAutodeskIntegration(
    org.id,
    project.id,
  );
  const hasAutodeskIntegration = !!autodeskIntegration?.integration;

  const {
    data: autodeskFilesData,
    isLoading: autodeskLoading,
    error: autodeskError,
  } = useAutodeskFiles(org.id, project.id, hasAutodeskIntegration);

  const { data: microsoftIntegrations } = useMicrosoftIntegrations(
    org.id,
    project.id,
  );
  const hasMicrosoftIntegration =
    (microsoftIntegrations?.integrations?.length ?? 0) > 0;

  const {
    data: microsoftFilesData,
    isLoading: microsoftLoading,
    error: microsoftError,
  } = useMicrosoftFiles(
    org.id,
    project.id,
    microsoftIntegrations?.integrations ?? [],
  );

  const sourceCardConfigBySource = useMemo<Record<SourceId, SourceCardConfig>>(
    () => ({
      autodesk: {
        hasIntegration: hasAutodeskIntegration,
        hasSession: hasAutodeskSession,
      },
      sharepoint: {
        hasIntegration: hasMicrosoftIntegration,
        hasSession: hasMicrosoftSession,
      },
      procore: { hasIntegration: false, disabled: true },
    }),
    [
      hasAutodeskIntegration,
      hasAutodeskSession,
      hasMicrosoftIntegration,
      hasMicrosoftSession,
    ],
  );

  const sourceFilesConfigBySource = useMemo<
    Record<SourceId, SourceFilesConfig>
  >(
    () => ({
      autodesk: {
        hasIntegration: hasAutodeskIntegration,
        files: autodeskFilesData?.files,
        loading: autodeskLoading,
        error: autodeskError,
        selectedKeys,
        onSelectionChange: setSelectedKeys,
      },
      sharepoint: {
        hasIntegration: hasMicrosoftIntegration,
        files: microsoftFilesData?.files,
        loading: microsoftLoading,
        error: microsoftError,
        selectedKeys,
        onSelectionChange: setSelectedKeys,
      },
      procore: {
        hasIntegration: false,
        files: undefined,
        loading: false,
        error: null,
        selectedKeys: [],
        onSelectionChange: () => {},
      },
    }),
    [
      hasAutodeskIntegration,
      hasMicrosoftIntegration,
      autodeskFilesData?.files,
      autodeskLoading,
      autodeskError,
      microsoftFilesData?.files,
      microsoftLoading,
      microsoftError,
      selectedKeys,
    ],
  );

  const totalSelected = sourceChoice ? selectedKeys.length : 0;
  const canConnect = totalSelected > 0 && !isConnecting;

  const handleBack = useCallback(() => {
    setImportError(null);
    if (step === "select-destination") {
      setStep("select-files");
      return;
    }

    setSourceChoice(null);
    setSelectedKeys([]);
    setDestinationPath(null);
    setStep("select-source");
  }, [step]);

  const handleSourceSelect = useCallback((source: SourceId) => {
    setSourceChoice(source);
    setStep("select-files");
  }, []);

  const trackIntegrationImportFiles = useCallback(() => {
    const source = sourceChoice ?? "unknown";

    trackCoreFeatureEvent("project_documents_uploaded", {
      org: org.name,
      project: project.name,
      files_count: totalSelected,
      type: "integration_import",
      source,
    });
  }, [
    org.name,
    project.name,
    totalSelected,
    sourceChoice,
    trackCoreFeatureEvent,
  ]);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const handleConnect = useCallback(async () => {
    setIsConnecting(true);
    setImportError(null);

    trackIntegrationImportFiles();

    try {
      if (sourceChoice === "sharepoint" && microsoftFilesData?.rawFiles) {
        const selectedSharepointFiles = microsoftFilesData.rawFiles.filter(
          (f) => selectedKeys.includes(f.id),
        );

        if (selectedSharepointFiles.length > 0) {
          const toastId = toast.loading(
            t("syncingFiles", { count: selectedSharepointFiles.length }),
          );

          try {
            await importMicrosoftFiles(
              org.id,
              project.id,
              selectedSharepointFiles.map((f) => ({
                id: f.id,
                name: f.name,
                path: f.path,
                integrationId: f.integrationId,
              })),
              destinationPath ?? undefined,
            );
            toast.dismiss(toastId);
            toast.success(
              t("syncedFilesCount", { count: selectedSharepointFiles.length }),
            );
          } catch {
            toast.dismiss(toastId);
            toast.error(tInt("microsoft.errorMessage"));
            setImportError(t("importErrorTryAgain"));
            return;
          }

          queryClient.invalidateQueries({
            queryKey: [
              "sharepoint-files",
              org.id,
              project.id,
              microsoftIntegrations?.integrations
                ?.map((integration) => integration.id)
                .join(","),
            ],
          });
        }
      }

      // Autodesk sync
      if (sourceChoice === "autodesk" && autodeskFilesData?.rawFiles) {
        const selectedAccFiles = autodeskFilesData.rawFiles.filter((f) =>
          selectedKeys.includes(f.id),
        );

        if (selectedAccFiles.length > 0) {
          const toastId = toast.loading(
            t("syncingFiles", { count: selectedAccFiles.length }),
          );

          try {
            const response = await importAutodeskFiles(
              org.id,
              project.id,
              selectedAccFiles,
              destinationPath ?? undefined,
            );

            toast.dismiss(toastId);

            if (response.success) {
              toast.success(
                t("syncedFilesCount", { count: selectedAccFiles.length }),
              );

              queryClient.invalidateQueries({
                queryKey: ["autodesk-document-files", org.id, project.id],
              });
            } else {
              setImportError(t("importErrorTryAgain"));
              return;
            }
          } catch {
            toast.dismiss(toastId);
            toast.error(tInt("microsoft.errorMessage"));
            setImportError(t("importErrorTryAgain"));
            return;
          }
        }
      }

      // Refresh project documents
      queryClient.invalidateQueries({
        queryKey: ["projectDocuments", org.id, project.id],
      });

      setSelectedKeys([]);
      onOpenChange(false);
    } catch (err) {
      console.error("Connect files error", { err });
      toast.error(tInt("microsoft.errorMessage"));
      setImportError(t("importErrorTryAgain"));
    } finally {
      setIsConnecting(false);
    }
  }, [
    sourceChoice,
    selectedKeys,
    microsoftFilesData?.rawFiles,
    autodeskFilesData?.rawFiles,
    onOpenChange,
    t,
    tInt,
    destinationPath,
    org,
    project,
    microsoftIntegrations?.integrations,
    queryClient,
    trackIntegrationImportFiles,
  ]);

  const currentStep =
    sourceChoice === null ? 1 : step === "select-files" ? 2 : 3;
  const stepTitle =
    sourceChoice === null
      ? t("step1Title")
      : step === "select-files"
        ? t("step2Title")
        : t("step3Title");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("connectYourFiles")}</DialogTitle>
          <p className="text-muted-foreground text-sm font-normal">
            {t("stepIndicator", { current: currentStep })} – {stepTitle}
          </p>
        </DialogHeader>

        {importError && (
          <div
            className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            role="alert"
          >
            {importError}
          </div>
        )}

        <div className="grid gap-2 py-2">
          {sourceChoice === null ? (
            <SelectSourceStep
              onSelect={handleSourceSelect}
              configBySource={sourceCardConfigBySource}
            />
          ) : step === "select-files" ? (
            <SelectFilesStep
              source={sourceChoice}
              onBack={handleBack}
              configBySource={sourceFilesConfigBySource}
            />
          ) : (
            <SelectDestinationStep
              orgId={org.id}
              projectId={project.id}
              destinationPath={destinationPath}
              onDestinationChange={setDestinationPath}
              onBack={handleBack}
            />
          )}
        </div>

        {sourceChoice !== null && (
          <DialogFooter>
            {step === "select-files" && (
              <Button
                type="button"
                onClick={() => setStep("select-destination")}
                disabled={!canConnect}
              >
                {totalSelected > 0
                  ? t("nextChooseDestination")
                  : t("selectAtLeastOneFile")}
              </Button>
            )}
            {step === "select-destination" && (
              <Button
                onClick={handleConnect}
                disabled={!canConnect}
                aria-busy={isConnecting}
              >
                {isConnecting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : totalSelected > 0 ? (
                  t("connectCountFiles", { count: totalSelected })
                ) : (
                  t("selectAtLeastOneFile")
                )}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
