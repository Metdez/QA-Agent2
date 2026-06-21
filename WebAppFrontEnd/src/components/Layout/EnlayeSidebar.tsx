"use client";

import * as React from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  useSidebar,
} from "@/components/ui/sidebar";
import { Organization } from "@/db";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { getProjectToolFromPath } from "./getProjectToolFromPath";
import { LinkSidebarMenuItem } from "./LinkSidebarMenuItem";
import { MobileOrgSelect } from "./MobileOrgSelect";
import { MobileProjectSelect } from "./MobileProjectSelect";
import { generateSidebarItems } from "./SidebarItems";

export { EnlayeSidebar };

export interface SidebarProps extends React.ComponentProps<typeof Sidebar> {
  orgs: { id: string; name: string }[];
  projects: { id: string; name: string; displayName: string }[];
  org: Organization;
}

function EnlayeSidebar({ orgs, projects, org, ...props }: SidebarProps) {
  const { state } = useSidebar();
  const t = useTranslations("sidebar");

  const params = useParams();
  const path = usePathname();
  const projectIdFromUrl = Array.isArray(params.project)
    ? params.project[0]
    : params.project;
  const project = projectIdFromUrl
    ? projects.find((p) => p.id === projectIdFromUrl)
    : undefined;

  const [lastProjectRemembered, setLastProjectRemembered] = useState<
    { id: string; name: string } | undefined
  >(undefined);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (project) setLastProjectRemembered(project);
  }, [project]);

  const items = generateSidebarItems(org, project, lastProjectRemembered, t);

  const currentProjectTool = useMemo(
    () => getProjectToolFromPath(org.id, project?.id, path),
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
    [org, project, path],
  );

  const toRenderItems = projectIdFromUrl ? items.project : items.company;
  const [firstItem, ...restItems] = toRenderItems.filter(
    (item) => !item.hidden,
  );
  const isProjectSidebar = projectIdFromUrl !== undefined;
  return (
    <Sidebar
      collapsible="icon"
      className="top-(--header-height) h-[calc(100svh-var(--header-height))]! shadow-lg"
      {...props}
    >
      <SidebarContent
        className={cn(
          isProjectSidebar
            ? "bg-sidebar-muted-surface text-sidebar-foreground"
            : "bg-white dark:bg-sidebar",
        )}
      >
        <SidebarGroup className="pt-6 pl-6 md:hidden">
          <SidebarGroupContent className="space-y-2">
            <MobileOrgSelect orgs={orgs} org={org} />
            <MobileProjectSelect
              orgId={org.id}
              project={project}
              projects={projects}
              currentProjectTool={currentProjectTool}
            />
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="p-0">
          <SidebarGroupContent>
            {firstItem && (
              <>
                <SidebarMenu>
                  <SidebarMenuItem
                    key={firstItem.id}
                    className={cn("mb-8 border-b border-border px-2", {
                      "bg-white dark:bg-sidebar": isProjectSidebar,
                      "bg-sidebar-muted-surface": !isProjectSidebar,
                    })}
                  >
                    <SidebarMenuButton
                      asChild
                      tooltip={firstItem.name}
                      className="!bg-transparent hover:!bg-transparent focus:!bg-transparent active:!bg-transparent data-[active=true]:!bg-transparent"
                    >
                      <Link
                        href={firstItem.url}
                        className="flex w-full items-center font-medium"
                      >
                        {state === "collapsed" && (
                          <span className="inline-flex size-4 shrink-0 items-center justify-center">
                            {firstItem.LeftIcon && <firstItem.LeftIcon />}
                            {firstItem.RightIcon && (
                              <span className="inline-flex [&>svg]:size-4 [&>svg]:shrink-0">
                                <firstItem.RightIcon />
                              </span>
                            )}
                          </span>
                        )}
                        <span className="min-w-0 truncate group-data-[collapsible=icon]:hidden">
                          {firstItem.name}
                        </span>
                        {firstItem.RightIcon && (
                          <span className="ml-auto [&>svg]:size-4 [&>svg]:shrink-0 group-data-[collapsible=icon]:hidden">
                            <firstItem.RightIcon />
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>

                {restItems.length > 0 && (
                  <SidebarMenu className="px-2 pb-2">
                    {restItems.map((item) => {
                      if (item.subItems) {
                        const SubItemsComponent = item.subItems;
                        return (
                          <React.Fragment key={item.id}>
                            <LinkSidebarMenuItem item={item} />
                            <SidebarMenuSub className="mr-0">
                              <SubItemsComponent />
                            </SidebarMenuSub>
                          </React.Fragment>
                        );
                      }
                      return <LinkSidebarMenuItem key={item.id} item={item} />;
                    })}
                  </SidebarMenu>
                )}
              </>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
