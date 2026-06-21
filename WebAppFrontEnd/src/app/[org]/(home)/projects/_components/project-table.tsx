"use client";

import { DataTable } from "@/components/shared/table";
import { Project } from "@/db/schema";
import { useColumns } from "./columns";

interface ProjectTableProps {
  data: Project[];
}

export function ProjectTable({ data }: ProjectTableProps) {
  const columns = useColumns();

  return <DataTable columns={columns} data={data} />;
}
