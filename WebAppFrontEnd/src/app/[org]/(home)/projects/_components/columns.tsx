import { Button } from "@/components/ui/button";
import { Project } from "@/db";
import { buildProjectUrl } from "@/lib/navigation";
import { ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

export function useColumns(): ColumnDef<Project>[] {
  const t = useTranslations();

  return [
    {
      accessorKey: "name",
      cell: ({ row }) => {
        return (
          <Link
            href={buildProjectUrl({
              orgId: row.original.orgId,
              projectId: row.original.id,
            })}
          >
            {row.original.name}
          </Link>
        );
      },
      header: ({ column }) => {
        const sorted = column.getIsSorted();
        return (
          <Button
            variant="ghost"
            className="flex w-full items-center justify-between"
            onClick={() => {
              const isSorted = column.getIsSorted();
              if (isSorted === "asc") {
                column.toggleSorting(true);
              } else {
                column.toggleSorting(false);
              }
            }}
          >
            <span>{t("projectsName")}</span>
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
    },
    {
      accessorKey: "createdAt",
      header: t("projectsCreatedAt"),
      cell: ({ row }) => {
        const date = row.getValue("createdAt") as Date;
        return date.toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
      },
    },
  ];
}
