import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarMenuButton, SidebarMenuItem } from "../ui/sidebar";
import { NavItem } from "./SidebarItems";

export { LinkSidebarMenuItem };

interface LinkSidebarMenuItemProps {
  item: NavItem;
}

function LinkSidebarMenuItem({ item }: LinkSidebarMenuItemProps) {
  const pathname = usePathname();

  return (
    <SidebarMenuItem className="rounded-lg w-full transition-colors">
      <SidebarMenuButton
        asChild
        tooltip={item.name}
        isActive={
          item.partial ? pathname.startsWith(item.url) : pathname === item.url
        }
      >
        <Link href={item.url} target={item._target}>
          {item.LeftIcon && <item.LeftIcon />}
          <span className="flex flex-1 items-center gap-1.5">
            <span className="truncate">{item.name}</span>
            {item.badge ? (
              <span className="shrink-0 rounded bg-green-200 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-green-950/80 uppercase dark:bg-green-950/50 dark:text-green-400">
                {item.badge}
              </span>
            ) : null}
          </span>
          {item.RightIcon && <item.RightIcon />}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
