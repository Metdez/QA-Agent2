"use client";

import { BuildIcon } from "@/components/icons/BuildIcon";
import { CheckSquareIcon } from "@/components/icons/CheckSquareIcon";
import { LibraryIcon } from "@/components/icons/LibraryIcon";
import { buildProjectUrl } from "@/lib/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SVGProps } from "react";
import { SidebarMenuSubButton, SidebarMenuSubItem } from "../../ui/sidebar";

export { AutomationNavSubItems };

type AutomationNavItem = {
  id: string;
  labelKey: "automationsLibrary" | "automationsBuild" | "automationsOutcome";
  path: string;
  Icon: React.ComponentType<SVGProps<SVGSVGElement>>;
};

const AUTOMATION_NAV_ITEMS: AutomationNavItem[] = [
  {
    id: "library",
    labelKey: "automationsLibrary",
    path: "/automations/library",
    Icon: LibraryIcon,
  },
  {
    id: "build",
    labelKey: "automationsBuild",
    path: "/automations/builder",
    Icon: BuildIcon,
  },
  {
    id: "outcome",
    labelKey: "automationsOutcome",
    path: "/automations/outcome",
    Icon: CheckSquareIcon,
  },
];

const AutomationNavSubItems: React.FC<{
  orgId: string;
  projectId: string;
}> = ({ orgId, projectId }) => {
  const pathname = usePathname();
  const t = useTranslations("sidebar");

  return (
    <>
      {AUTOMATION_NAV_ITEMS.map(({ id, labelKey, path, Icon }) => {
        const url = buildProjectUrl({ orgId, projectId, path });
        return (
          <SidebarMenuSubItem key={id}>
            <SidebarMenuSubButton asChild isActive={pathname.startsWith(url)}>
              <Link href={url}>
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{t(labelKey)}</span>
              </Link>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        );
      })}
    </>
  );
};
