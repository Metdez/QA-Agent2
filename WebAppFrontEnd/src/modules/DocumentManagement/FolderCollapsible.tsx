"use client";

import { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import type { Organization, Project } from "@/db/schema";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { FolderNode } from "@/utils/file-tree";
import { ChevronRight, FolderClosedIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FolderContentsView } from "./FolderContentsView";

export { FolderCollapsible };
export type { FolderViewProps };

interface FolderViewProps {
  folder: FolderNode<DocumentItem>;
  currentPath: string;
  org: Pick<Organization, "id" | "name">;
  project: Pick<Project, "id" | "name">;
  level: number;
  developerMode?: boolean;
}

const FolderCollapsible = ({
  folder,
  currentPath,
  org,
  project,
  level,
  developerMode,
}: FolderViewProps) => {
  const [isExpanded, setIsExpanded] = useState(!!developerMode);
  const currentFolderPath = `${currentPath}/${folder.name}`;

  const toggleFolder = () => setIsExpanded((prev) => !prev);

  return (
    <>
      <TableRow>
        <TableCell
          className="flex items-center gap-2"
          style={{ paddingLeft: `${level * 16}px` }}
        >
          <div className="w-4">
            {folder.children && (
              <ChevronRight
                className={cn(
                  "h-4 w-4 text-gray-500 transition-transform",
                  isExpanded && "rotate-90",
                )}
                onClick={toggleFolder}
              />
            )}
          </div>
          <FolderClosedIcon className="h-4 w-4 flex-shrink-0 fill-slate-400 text-slate-500" />
          <Link
            href={currentFolderPath}
            className="flex min-w-0 flex-1 flex-col"
          >
            <div className="flex">
              <span className="no-scrollbar w-0 flex-1 overflow-scroll whitespace-nowrap">
                {folder.name}
              </span>
            </div>
          </Link>
        </TableCell>
      </TableRow>

      {isExpanded && (
        <FolderContentsView
          documents={folder.children || []}
          level={level + 1}
          currentPath={currentFolderPath}
          org={org}
          project={project}
          developerMode={developerMode}
        />
      )}
    </>
  );
};
