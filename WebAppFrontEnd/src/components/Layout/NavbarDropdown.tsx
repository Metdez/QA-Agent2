"use client";

import SearchInput from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import React, { useDeferredValue, useMemo, useState } from "react";

export { NavbarDropdown };

type NavbarDropdownItem = {
  id: string;
  label: string;
  href: string;
  isActive?: boolean;
};

type NavbarDropdownProps = {
  currentLabel: string;
  currentHref: string;
  items: NavbarDropdownItem[];
  searchPlaceholder: string;
  noResultsLabel: string;
  minItemsForDropdown?: number;
};

const NavbarDropdown: React.FC<NavbarDropdownProps> = ({
  currentLabel,
  currentHref,
  items,
  searchPlaceholder,
  noResultsLabel,
  minItemsForDropdown = 2,
}) => {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);

  const filteredItems = useMemo(
    () =>
      items.filter((item) =>
        item.label.toLowerCase().includes(deferredSearch.trim().toLowerCase()),
      ),
    [items, deferredSearch],
  );

  const shouldRenderDropdown = items.length >= minItemsForDropdown;

  return (
    <div className="flex items-center gap-1">
      {shouldRenderDropdown ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="hidden h-auto gap-1 px-0! py-0! text-sm font-normal text-white hover:bg-transparent hover:text-gray-200 md:inline-flex items-center"
            >
              {currentLabel}
              <ChevronDown className="size-4 shrink-0 opacity-80" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            <div className="p-2">
              <SearchInput
                searchTerm={search}
                setSearchTerm={setSearch}
                placeholder={searchPlaceholder}
                onKeyDown={(e) => e.stopPropagation()}
              />
            </div>
            <div className="mx-2 my-1 border-t" />
            {filteredItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="focus:ring-0 focus-visible:ring-0"
              >
                <DropdownMenuItem
                  className={cn("cursor-pointer", item.isActive && "bg-accent")}
                >
                  {item.label}
                </DropdownMenuItem>
              </Link>
            ))}
            {filteredItems.length === 0 && (
              <DropdownMenuItem disabled>{noResultsLabel}</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex items-center">
          <Link
            className="hidden text-white transition-colors hover:text-gray-200 md:inline text-sm"
            href={currentHref}
          >
            {currentLabel}
          </Link>
        </div>
      )}
    </div>
  );
};
