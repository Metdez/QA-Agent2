"use client";
import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { ConfirmPopup } from "@/components/confirm-popup";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Organization, Project } from "@/db/schema";
import { useAnalytics } from "@/hooks/use-analytics";
import { EllipsisVerticalIcon } from "lucide-react";
import { useState } from "react";
import type { DocumentSource } from "../../document/DocumentTree/types";
import { getLogo } from "../getLogo";
import type { SourceAction } from "./useSourceActionGroups";
import { useSourceActionGroups } from "./useSourceActionGroups";

type FileActionsProps = {
  file: DocumentItem;
  org: Pick<Organization, "id" | "name">;
  project: Pick<Project, "id" | "name">;
  origins: DocumentSource[];
};

export const FileActions: React.FC<FileActionsProps> = ({
  file,
  org,
  project,
  origins,
}) => {
  const { trackCoreFeatureEvent } = useAnalytics();
  const actionGroups = useSourceActionGroups({
    file,
    orgId: org.id,
    projectId: project.id,
    origins,
  });

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<SourceAction | null>(null);

  if (actionGroups.length === 0) return null;

  const confirm = confirmAction?.confirm;

  return (
    <>
      <ConfirmPopup
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) setConfirmAction(null);
        }}
        title={confirm?.title ?? ""}
        description={confirm?.description ?? ""}
        confirmLabel={confirm?.confirmLabel ?? ""}
        cancelLabel={confirm?.cancelLabel ?? "Cancel"}
        onConfirm={() => {
          if (!confirmAction) return;

          trackCoreFeatureEvent("project_documents_file_action", {
            org: org.name,
            project: project.name,
            action_type: confirmAction.actionType,
          });

          void confirmAction.onClick();
        }}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon">
            <EllipsisVerticalIcon className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {actionGroups.map((group, index) => {
            const Logo = group.source ? getLogo(group.source) : null;

            return (
              <div key={group.source?.kind ?? "ENLAYE"}>
                {group.source && (
                  <>
                    {index > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuLabel className="flex items-center gap-2 px-2 py-1 text-sm font-medium">
                      {Logo && <Logo className="h-4 w-4" />}
                      <span>{group.label}</span>
                    </DropdownMenuLabel>
                  </>
                )}

                {group.actions.map((action) => (
                  <DropdownMenuItem
                    key={action.label}
                    onClick={(e) => {
                      e.stopPropagation();

                      if (action.confirm) {
                        setConfirmAction(action);
                        setConfirmOpen(true);
                        return;
                      }

                      trackCoreFeatureEvent("project_documents_file_action", {
                        org: org.name,
                        project: project.name,
                        action_type: action.actionType,
                      });

                      void action.onClick();
                    }}
                    className="cursor-pointer"
                    variant={action.variant}
                  >
                    <action.icon className="size-4" />
                    <span>{action.label}</span>
                  </DropdownMenuItem>
                ))}
              </div>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};
