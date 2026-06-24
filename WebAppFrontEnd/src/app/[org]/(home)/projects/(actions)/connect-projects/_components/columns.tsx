import { Button } from "@/components/ui/button";
import { Project } from "@/db";
import { useAutodeskIntegrationsByOrg } from "@/modules/autodesk/hooks/use-autodesk-integrations";
import { AccProject } from "@/modules/autodesk/types";
import { CellContext, ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { AutodeskConnectionCell } from "./autodesk-connection-cell";
import { MicrosoftSiteDriveCell } from "./microsoft-integration-cell";

export function useColumns({
  orgId,
  accProjects,
  hasAccSession,
  hasMicrosoftSession,
}: {
  orgId: string;
  accProjects: AccProject[];
  hasAccSession: boolean;
  hasMicrosoftSession: boolean;
}): ColumnDef<Project>[] {
  const t = useTranslations();

  const { data: orgIntegrations } = useAutodeskIntegrationsByOrg(orgId);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const linkedAutodeskProjectIds = useMemo(() => {
    if (!orgIntegrations?.integrations) return new Set<string>();
    return new Set(orgIntegrations.integrations.map((i) => i.accProjectId));
  }, [orgIntegrations?.integrations]);

  const accColumn: ColumnDef<Project> = {
    id: "connectionStatus",
    header: t("integrations.autodesk.connectionStatus"),
    size: 20,
    cell: ({ row }: CellContext<Project, unknown>) => {
      if (!hasAccSession) {
        return <span className="text-muted-foreground text-sm">—</span>;
      }

      return (
        <AutodeskConnectionCell
          orgId={orgId}
          projectId={row.original.id}
          accProjects={accProjects}
          linkedAutodeskProjectIds={linkedAutodeskProjectIds}
        />
      );
    },
  };

  const microsoftColumn: ColumnDef<Project> = {
    id: "microsoft",
    header: t("integrations.microsoft.connectionStatus"),
    size: 40,
    cell: ({ row }: CellContext<Project, unknown>) => {
      if (!hasMicrosoftSession) {
        return <span className="text-muted-foreground text-sm">—</span>;
      }

      return (
        <MicrosoftSiteDriveCell orgId={orgId} projectId={row.original.id} />
      );
    },
  };

  return [
    {
      accessorKey: "name",
      header: ({ column }) => {
        const sorted = column.getIsSorted();
        return (
          <Button
            variant="ghost"
            className="flex w-full items-center justify-between px-2"
            onClick={() => {
              const isSorted = column.getIsSorted();
              if (isSorted === "asc") {
                column.toggleSorting(true);
              } else {
                column.toggleSorting(false);
              }
            }}
          >
            <span>{t("connectProjectsEnlayeProjects")}</span>
            {sorted === "asc" ? (
              <ArrowUp className="ml-2 h-4 w-4" />
            ) : sorted === "desc" ? (
              <ArrowDown className="ml-2 h-4 w-4" />
            ) : (
              <ArrowUp className="ml-2 h-4 w-4 opacity-30" />
            )}
          </Button>
        );
      },
      size: 80,
    },
    accColumn,
    microsoftColumn,
  ];
}
