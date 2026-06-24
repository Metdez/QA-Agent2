import { cn } from "@/lib/utils";

export type FieldEventStatus = "DRAFT" | "OPEN" | "CLOSED";

const statusConfig = {
  CLOSED: {
    label: "Closed",
    className: "bg-green-600 text-slate-50",
  },
  OPEN: {
    label: "Open",
    className: "bg-green-600 text-slate-50",
  },
  DRAFT: {
    label: "Draft",
    className: "bg-gray-500 text-slate-50",
  },
} as const;

export interface StatusLabelProps {
  status: FieldEventStatus;
  className?: string;
}

export function StatusLabel({ status, className }: StatusLabelProps) {
  const config = statusConfig[status];

  return (
    <div
      className={cn(
        "flex items-center justify-center px-2 py-0.5 rounded-[10px] text-[11px] font-medium",
        config.className,
        className,
      )}
    >
      {config.label}
    </div>
  );
}

export function formatStatus(status: FieldEventStatus): string {
  return statusConfig[status].label;
}
