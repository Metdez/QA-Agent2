"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import React from "react";

export { DownloadFormatMenu };
export type { DownloadOption };

type DownloadOption<T extends string> = { value: T; label: string };

/**
 * A dropdown of download-format choices. Generic over the format value so it can
 * serve both automation templates (xlsx/csv/ods) and job results (pdf/excel/table).
 * `children` is the trigger element (rendered via `asChild`).
 */
function DownloadFormatMenu<T extends string>({
  options,
  onSelect,
  children,
  align = "end",
  contentClassName,
}: {
  options: readonly DownloadOption<T>[];
  onSelect: (value: T) => void;
  children: React.ReactNode;
  align?: "start" | "center" | "end";
  contentClassName?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className={contentClassName}>
        {options.map((option) => (
          <DropdownMenuItem
            key={option.value}
            className="cursor-pointer"
            onClick={() => onSelect(option.value)}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
