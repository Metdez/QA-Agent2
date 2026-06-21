import { cn } from "@/lib/utils";
import React from "react";

export { EmptyState };

/** A centered "nothing here" card. Pass `className` (e.g. `py-8`) to tweak spacing. */
const EmptyState: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div
    className={cn(
      "rounded-lg bg-white py-12 text-center shadow-sm dark:bg-slate-800",
      className,
    )}
  >
    <p className="text-slate-600 dark:text-slate-300">{children}</p>
  </div>
);
