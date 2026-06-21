"use client";

import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";
import Link from "next/link";

interface HomeNavLinkProps {
  href: string;
  label: string;
  Icon: LucideIcon;
  isActive?: boolean;
}

export default function HomeNavLink({
  href,
  label,
  Icon,
  isActive,
}: HomeNavLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2 rounded-md transition-colors duration-300 py-2 px-4",
        {
          "bg-muted": isActive,
          "hover:bg-muted/60 text-gray-800": !isActive,
        },
      )}
    >
      <Icon className="w-5 h-5" />
      {label}
    </Link>
  );
}
