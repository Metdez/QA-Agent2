"use client";

import { buildOrgUrl } from "@/lib/navigation";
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

export { MobileOrgSelect };

interface MobileProjectSelectProps {
  orgs: { id: string; name: string }[];
  org: { id: string; name: string };
}

function MobileOrgSelect({ org, orgs }: MobileProjectSelectProps) {
  const t = useTranslations("sidebar");
  if (orgs.length < 2) return null;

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
                <span>{org?.name ?? t("project")}</span>
                <ChevronDown className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {orgs.map((orgOption) => (
                <DropdownMenuItem
                  key={orgOption.id}
                  className={cn({
                    "bg-accent": orgOption.id === org?.id,
                  })}
                >
                  <Link
                    href={buildOrgUrl(orgOption.id, "/")}
                    className="h-full w-full"
                  >
                    {orgOption.name}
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
