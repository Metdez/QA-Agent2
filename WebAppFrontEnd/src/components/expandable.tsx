import { ChevronDown, ChevronRight } from "lucide-react";
import { ReactNode } from "react";

interface ExpandableProps {
  title: string;
  children: ReactNode;
  subtitle?: ReactNode;
}

export const Expandable = ({ title, children, subtitle }: ExpandableProps) => {
  return (
    <details className="rounded-lg border border-gray-300 group overflow-clip">
      <summary className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors">
        <div className="flex items-center gap-2">
          <span className="font-semibold">{title}</span>
          {subtitle && (
            <span className="text-sm text-gray-500">{subtitle}</span>
          )}
        </div>
        <ChevronRight className="h-4 w-4 text-gray-500 group-open:hidden" />
        <ChevronDown className="h-4 w-4 text-gray-500 hidden group-open:block" />
      </summary>
      <div className="border-t border-gray-300 p-6">{children}</div>
    </details>
  );
};
