import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export { ChatSidebarItem };

interface LinkSidebarMenuItemProps {
  name: string;
  Icon?: LucideIcon;
  url: string;
  action?: React.ReactNode;
}

function ChatSidebarItem({
  name,
  Icon,
  url,
  action,
}: LinkSidebarMenuItemProps) {
  const pathname = usePathname();

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={pathname === url}>
        <Link href={url}>
          {Icon && <Icon className="size-4" />}
          <span className="truncate text-left">{name}</span>
        </Link>
      </SidebarMenuButton>
      {action}
    </SidebarMenuItem>
  );
}
