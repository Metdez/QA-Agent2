"use client";

import { DataTable } from "@/components/shared/table";
import { Project } from "@/db";
import { AccProject } from "@/modules/autodesk/types";
import { useColumns } from "./columns";

interface ConnectProjectTableProps {
  orgId: string;
  accProjects: AccProject[];
  enlayeProjects: Project[];
  hasAccSession: boolean;
  hasMicrosoftSession: boolean;
}

export function ConnectProjectTable({
  orgId,
  accProjects,
  enlayeProjects,
  hasAccSession,
  hasMicrosoftSession,
}: ConnectProjectTableProps) {
  const columns = useColumns({
    orgId,
    accProjects,
    hasAccSession,
    hasMicrosoftSession,
  });

  return <DataTable columns={columns} data={enlayeProjects} />;
}
