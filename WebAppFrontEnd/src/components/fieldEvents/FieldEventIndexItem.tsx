import type { FieldEventIndexItem } from "@/app/[org]/[project]/FieldEventLog/page";
import { Card } from "@/components/ui/card";
import { buildProjectUrl } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Clock, MapPin, ShieldAlert, User } from "lucide-react";
import Link from "next/link";
import { StatusLabel } from "./StatusLabel";

export interface FieldEventIndexItemProps {
  org: string;
  project: string;
  event: FieldEventIndexItem;
}

const priorityConfig = {
  HIGH: {
    label: "High Priority",
    className: "bg-[#ff3300] text-slate-50",
  },
  MEDIUM: {
    label: "Medium Priority",
    className: "bg-orange-500 text-slate-50",
  },
  LOW: {
    label: "Low Priority",
    className: "bg-green-500 text-slate-50",
  },
};

export function FieldEventIndexItem({
  org,
  project,
  event,
}: FieldEventIndexItemProps) {
  return (
    <Link
      href={buildProjectUrl({
        orgId: org,
        projectId: project,
        path: `/FieldEventLog/${event.id}`,
      })}
    >
      <Card className="hover:bg-accent flex flex-col gap-4 p-4 duration-200">
        <div className="flex flex-row items-center justify-start gap-2">
          <div
            className={cn(
              "flex items-center justify-center rounded-[10px] px-2 py-0.5 text-[11px] font-medium",
              priorityConfig[event.priority].className,
            )}
          >
            {priorityConfig[event.priority].label}
          </div>
          <StatusLabel status={event.status} />
        </div>

        <h3 className="text-[18px] leading-none font-semibold">
          {event.title}
        </h3>

        {/* Metadata */}
        <div className="flex flex-row flex-wrap gap-x-5 gap-y-2">
          {event.user?.name && (
            <IconLabel Icon={User} label={event.user.name} />
          )}

          <IconLabel Icon={Clock} label={formatTimeAgo(event.createdAt)} />

          {event.location && <IconLabel Icon={MapPin} label={event.location} />}

          {event.accIssueSubtypeLabel && (
            <IconLabel Icon={ShieldAlert} label={event.accIssueSubtypeLabel} />
          )}
        </div>
      </Card>
    </Link>
  );
}

const IconLabel = ({
  Icon,
  label,
}: {
  Icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactNode;
  label: string;
}) => {
  return (
    <div className="flex flex-row items-center gap-1 text-gray-500">
      <Icon className="h-4 w-4" />
      <span className="text-sm tracking-tight">{label}</span>
    </div>
  );
};

const formatTimeAgo = (date: Date) => {
  const now = new Date();
  const diffInMs = now.getTime() - date.getTime();
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));

  if (diffInMinutes < 1) return "Just now";
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d ago`;

  // For older dates, show the actual date in local timezone
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};
