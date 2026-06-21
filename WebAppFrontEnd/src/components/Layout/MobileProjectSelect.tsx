"use client";

import { buildProjectUrl } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "../ui/sidebar";

export { MobileProjectSelect };

interface MobileProjectSelectProps {
  orgId: string;
  project: { id: string; name: string; displayName: string } | undefined;
  projects: { id: string; name: string; displayName: string }[];
  currentProjectTool?: string;
}

function MobileProjectSelect({
  orgId,
  project: currentProject,
  projects,
  currentProjectTool,
}: MobileProjectSelectProps) {
  const t = useTranslations("sidebar");

  return (
    <SidebarMenu>
      <SidebarMenuItem key="project">
        <SidebarMenuButton asChild>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="flex flex-row items-center justify-between gap-2 shadow-md"
              >
                <span>{currentProject?.displayName ?? t("project")}</span>
                <ChevronDown className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {projects.map((project) => (
                <DropdownMenuItem
                  key={project.id}
                  className={cn({
                    "bg-accent": project.id === currentProject?.id,
                  })}
                >
                  <Link
                    href={buildProjectUrl({
                      orgId,
                      projectId: project.id,
                      path: currentProjectTool && `/${currentProjectTool}`,
                    })}
                    className="h-full w-full"
                  >
                    {project.displayName}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
