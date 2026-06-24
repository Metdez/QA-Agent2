"use client";

import { ConfirmPopup } from "@/components/confirm-popup";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAutodeskIntegration } from "@/modules/autodesk/hooks/use-autodesk-integrations";
import { useManageAutodeskIntegration } from "@/modules/autodesk/hooks/use-manage-autodesk-integration";
import { AccProject } from "@/modules/autodesk/types";
import { Check, ChevronsUpDown, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function AutodeskConnectionCell({
  orgId,
  projectId,
  accProjects,
  linkedAutodeskProjectIds,
}: {
  orgId: string;
  projectId: string;
  accProjects: AccProject[];
  linkedAutodeskProjectIds: Set<string>;
}) {
  const { data: projectIntegration } = useAutodeskIntegration(orgId, projectId);
  const autodeskIntegrationManager = useManageAutodeskIntegration();
  const [confirmUnlinkOpen, setConfirmUnlinkOpen] = useState(false);

  const t = useTranslations();

  const linkedProject = accProjects.find(
    (p) => p.id === (projectIntegration?.integration?.accProjectId ?? null),
  );

  const onLink = (accProject: AccProject) => {
    autodeskIntegrationManager.mutate({
      orgId,
      projectId,
      accProjectId: accProject.id,
      accHubId: accProject.hubId,
      accProjectName: accProject.name,
    });
  };

  const onUnlink = () => {
    setConfirmUnlinkOpen(true);
  };

  const confirmUnlink = () => {
    autodeskIntegrationManager.mutate({
      projectId,
      orgId,
    });
  };

  return (
    <>
      <ConfirmPopup
        open={confirmUnlinkOpen}
        onOpenChange={setConfirmUnlinkOpen}
        onConfirm={confirmUnlink}
        isPending={autodeskIntegrationManager.isPending}
        title={t("connectProjectsConfirmRemovalTitle")}
        description={t("connectProjectsConfirmRemovalDescription", {
          label: linkedProject?.name ?? "Unknown Project",
        })}
        confirmLabel={t("connectProjectsConfirmRemovalConfirm")}
        confirmingLabel={t("connectProjectsConfirmRemovalConfirming")}
        cancelLabel={t("cancel")}
      />
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            className="w-full justify-between"
          >
            <div className="flex items-center gap-2">
              <div
                className={`h-2 w-2 rounded-full ${linkedProject ? "bg-green-500" : "bg-red-500"}`}
              />
              {linkedProject
                ? linkedProject.name
                : t("connectProjectsSelectProject")}
            </div>
            <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-full p-0">
          <Command>
            <CommandInput placeholder={t("connectProjectsSearchProject")} />
            <CommandList>
              <CommandEmpty>{t("connectProjectsNoProjectsFound")}</CommandEmpty>
              {linkedProject && (
                <CommandGroup>
                  <CommandItem onSelect={onUnlink} className="text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    {t("connectProjectsUnlinkProject")}
                  </CommandItem>
                </CommandGroup>
              )}
              {linkedProject && <CommandSeparator />}
              <CommandGroup>
                {accProjects.map((accProject) => {
                  const isAlreadyLinked = linkedAutodeskProjectIds.has(
                    accProject.id,
                  );
                  const isCurrentlySelected =
                    linkedProject?.id === accProject.id;

                  return (
                    <CommandItem
                      key={accProject.id}
                      value={accProject.name}
                      disabled={isAlreadyLinked}
                      onSelect={() => {
                        if (
                          !isAlreadyLinked &&
                          accProject.id !== linkedProject?.id
                        ) {
                          onLink(accProject);
                        }
                      }}
                      className={
                        isAlreadyLinked ? "cursor-not-allowed opacity-50" : ""
                      }
                    >
                      <div className="flex w-full items-center justify-between">
                        {accProject.name}
                        {isCurrentlySelected && <Check className="h-4 w-4" />}
                      </div>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </>
  );
}
