import { cn } from "@/lib/utils";

export { AutomationTypeBadge };

const AutomationTypeBadge: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <span
    className={cn(
      "inline-flex w-fit whitespace-nowrap rounded-md bg-sky-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-sky-900/40 dark:text-sky-200",
      className,
    )}
  >
    {children}
  </span>
);
