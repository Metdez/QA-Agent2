"use client";

import { MicrosoftDrive } from "@/app/api/microsoft/api";
import { ConfirmPopup } from "@/components/confirm-popup";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { groupBy } from "@/lib/group-by";
import {
  useCreateMicrosoftIntegration,
  useDeleteIntegration,
} from "@/modules/microsoft/hooks/use-manage-microsoft-integration";
import { useMicrosoftDrives } from "@/modules/microsoft/hooks/use-microsoft-drives";
import { useMicrosoftIntegrations } from "@/modules/microsoft/hooks/use-microsoft-integrations";
import { useMicrosoftSites } from "@/modules/microsoft/hooks/use-microsoft-sites";
import { Check, ChevronsUpDown, Plus, Trash } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

const MAX_ROWS = 5;

type DriveEntry = {
  driveId: string;
  driveName: string;
  integrationId: string | null;
};

type Row = {
  siteId: string;
  siteName: string;
  drives: DriveEntry[];
};

const EMPTY_ROW: Row = { siteId: "", siteName: "", drives: [] };

const groupIntegrationsIntoRows = (
  integrations: {
    id: string;
    siteId: string;
    driveId: string;
    siteName?: string;
    driveName?: string;
  }[],
): Row[] => {
  const grouped = groupBy(integrations, (i) => i.siteId);

  return Array.from(grouped, ([siteId, items]) => ({
    siteId,
    siteName: items[0]?.siteName ?? "",
    drives: items.map(
      (i): DriveEntry => ({
        driveId: i.driveId,
        driveName: i.driveName ?? "",
        integrationId: i.id,
      }),
    ),
  }));
};

const getDriveLabel = (
  row: Row,
  availableDrives: MicrosoftDrive[],
  loading: boolean,
  t: ReturnType<typeof useTranslations>,
): string => {
  if (loading) return t("loading", { defaultValue: "Loading…" });
  if (row.drives.length === 0) return t("connectProjectsSelectDrive");
  if (row.drives.length === 1) {
    return (
      availableDrives.find((d) => d.id === row.drives[0].driveId)?.name ??
      "Unknown Document Library"
    );
  }
  return t("connectProjectsDrivesSelected", { count: row.drives.length });
};

export function MicrosoftSiteDriveCell({
  orgId,
  projectId,
}: {
  orgId: string;
  projectId: string;
}) {
  const t = useTranslations();
  const [rows, setRows] = useState<Row[] | undefined>(undefined);
  const [pendingDeleteIndex, setPendingDeleteIndex] = useState<number | null>(
    null,
  );

  const { data: initialRows } = useMicrosoftIntegrations<Row[] | undefined>(
    orgId,
    projectId,
    {
      select: (data) => {
        if (!data?.integrations?.length) return undefined;
        return groupIntegrationsIntoRows(data.integrations);
      },
    },
  );

  const effectiveRows = useMemo(
    () => rows ?? initialRows ?? [EMPTY_ROW],
    [rows, initialRows],
  );

  const createMutation = useCreateMicrosoftIntegration(orgId, projectId);
  const deleteMutation = useDeleteIntegration(orgId, projectId);
  const { data: sitesData, isLoading: sitesLoading } = useMicrosoftSites();
  const driveResults = useMicrosoftDrives(effectiveRows);
  const sites = sitesData?.sites ?? [];

  const updateRow = (index: number, patch: Partial<Row>) => {
    setRows(
      effectiveRows.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    );
  };

  const confirmRemoveIntegration = () => {
    if (pendingDeleteIndex === null) return;
    const row = effectiveRows[pendingDeleteIndex];
    for (const d of row.drives) {
      if (d.integrationId) deleteMutation.mutate(d.integrationId);
    }
    setRows(effectiveRows.filter((_, i) => i !== pendingDeleteIndex));
    setPendingDeleteIndex(null);
  };

  const addRow = () => {
    if (effectiveRows.length >= MAX_ROWS) return;
    setRows([...effectiveRows, EMPTY_ROW]);
  };

  const setRowSite = (index: number, siteId: string, siteName: string) => {
    updateRow(index, { siteId, siteName, drives: [] });
  };

  const toggleRowDrive = (index: number, drive: MicrosoftDrive) => {
    const row = effectiveRows[index];
    const existingIndex = row.drives.findIndex((d) => d.driveId === drive.id);

    if (existingIndex >= 0) {
      const removed = row.drives[existingIndex];
      if (removed.integrationId) deleteMutation.mutate(removed.integrationId);
      updateRow(index, {
        drives: row.drives.filter((_, i) => i !== existingIndex),
      });
    } else {
      createMutation.mutate(
        {
          siteId: row.siteId,
          driveId: drive.id,
          siteName: row.siteName,
          driveName: drive.name,
        },
        {
          onSuccess: (result) => {
            const integration = result?.integration;
            updateRow(index, {
              drives: [
                ...row.drives,
                {
                  driveId: drive.id,
                  driveName: drive.name,
                  integrationId: integration?.id ?? null,
                },
              ],
            });
          },
        },
      );
    }
  };

  const pendingDeleteRow =
    pendingDeleteIndex !== null ? effectiveRows[pendingDeleteIndex] : null;
  const pendingDeleteLabel =
    pendingDeleteRow?.siteName && pendingDeleteRow?.drives[0]?.driveName
      ? `${pendingDeleteRow.siteName} – ${pendingDeleteRow.drives[0].driveName}`
      : (pendingDeleteRow?.siteName ?? undefined);

  return (
    <>
      <ConfirmPopup
        open={pendingDeleteIndex !== null}
        onOpenChange={(open) => !open && setPendingDeleteIndex(null)}
        onConfirm={confirmRemoveIntegration}
        isPending={createMutation.isPending || deleteMutation.isPending}
        title={t("connectProjectsConfirmRemovalTitle")}
        description={t("connectProjectsConfirmRemovalDescription", {
          label: pendingDeleteLabel ?? "Unknown Site",
        })}
        confirmLabel={t("connectProjectsConfirmRemovalConfirm")}
        confirmingLabel={t("connectProjectsConfirmRemovalConfirming")}
        cancelLabel={t("cancel")}
      />
      <div className="flex min-w-[280px] flex-col gap-2">
        {effectiveRows.map((row, index) => {
          const drives = driveResults[index]?.data?.drives ?? [];
          const drivesLoading = driveResults[index]?.isLoading ?? false;
          const selectedSite = sites.find((s) => s.id === row.siteId);
          const selectedDriveIds = new Set(row.drives.map((d) => d.driveId));

          return (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="h-8 min-w-[100px] flex-1 justify-between"
                    disabled={sitesLoading}
                  >
                    <div className="flex items-center gap-2 overflow-x-auto">
                      <div
                        className={`h-2 w-2 rounded-full ${row.siteId ? "bg-green-500" : "bg-red-500"}`}
                      />
                      <span className="truncate">
                        {selectedSite
                          ? selectedSite.displayName || selectedSite.name
                          : sitesLoading
                            ? t("loading", { defaultValue: "Loading…" })
                            : t("connectProjectsSelectProject")}
                      </span>
                    </div>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-full p-0">
                  <Command>
                    <CommandInput
                      placeholder={t("connectProjectsSearchProject")}
                    />
                    <CommandList>
                      <CommandEmpty>
                        {t("connectProjectsNoProjectsFound")}
                      </CommandEmpty>
                      <CommandGroup>
                        {sites.map((site) => (
                          <CommandItem
                            key={site.id}
                            value={site.displayName || site.name}
                            onSelect={() =>
                              setRowSite(
                                index,
                                site.id,
                                site.displayName || site.name,
                              )
                            }
                          >
                            <div className="flex w-full items-center justify-between">
                              {site.displayName || site.name}
                              {row.siteId === site.id && (
                                <Check className="h-4 w-4" />
                              )}
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="h-8 min-w-[100px] flex-1 justify-between"
                    disabled={!row.siteId || drivesLoading}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className={`h-2 w-2 rounded-full ${row.drives.length > 0 ? "bg-green-500" : "bg-red-500"}`}
                      />
                      <span className="truncate">
                        {getDriveLabel(row, drives, drivesLoading, t)}
                      </span>
                    </div>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-full p-0">
                  <Command>
                    <CommandInput
                      placeholder={t("connectProjectsSearchProject")}
                    />
                    <CommandList>
                      <CommandEmpty>
                        {t("connectProjectsNoProjectsFound")}
                      </CommandEmpty>
                      <CommandGroup>
                        {drives.map((drive) => {
                          const isSelected = selectedDriveIds.has(drive.id);
                          return (
                            <CommandItem
                              key={drive.id}
                              value={drive.name}
                              onSelect={() => toggleRowDrive(index, drive)}
                            >
                              <div className="flex w-full items-center justify-between">
                                <div className="flex items-center gap-2 overflow-x-auto">
                                  <div
                                    className={`h-4 w-4 rounded border ${
                                      isSelected
                                        ? "bg-primary border-primary"
                                        : "border-input"
                                    } flex items-center justify-center`}
                                  >
                                    {isSelected && (
                                      <Check className="h-3 w-3 text-primary-foreground" />
                                    )}
                                  </div>
                                  {drive.name}
                                </div>
                              </div>
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {((row.drives.length > 0 && row.siteId) || index !== 0) && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() => setPendingDeleteIndex(index)}
                  aria-label={t("delete", { defaultValue: "Delete" })}
                >
                  <Trash className="h-4 w-4" />
                </Button>
              )}
            </div>
          );
        })}

        {effectiveRows.length < MAX_ROWS && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={addRow}
            aria-label={t("addRow", { defaultValue: "Add Row" })}
          >
            <Plus className="h-4 w-4" />
          </Button>
        )}
      </div>
    </>
  );
}
