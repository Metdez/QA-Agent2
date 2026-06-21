"use client";

import { GitBranchIcon } from "@/components/icons/GitBranchIcon";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";

export { BranchHoverCard };

type IntegrationsHoverCardProps = {
  /** Content shown in the hover card (e.g. integration list or source pills). */
  children: React.ReactNode;
  /** Optional class for the status dot (e.g. "bg-green-500", "bg-red-500"). */
  statusDotClassName?: string;
  /** Optional class for the trigger button. */
  triggerClassName?: string;
  openDelay?: number;
};

const BranchHoverCard: React.FC<IntegrationsHoverCardProps> = ({
  children,
  statusDotClassName,
  triggerClassName,
  openDelay = 100,
}) => {
  return (
    <HoverCard openDelay={openDelay}>
      <HoverCardTrigger asChild>
        <div className="hidden md:flex">
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "relative p-0 text-black hover:text-black dark:hover:text-white",
              triggerClassName,
            )}
          >
            <GitBranchIcon className="size-5" />
            <div
              className={cn(
                "absolute right-1.5 bottom-1.5 size-2 rounded-full",
                statusDotClassName,
              )}
            />
          </Button>
        </div>
      </HoverCardTrigger>
      <HoverCardContent className="flex w-fit flex-col rounded-xl p-0">
        {children}
      </HoverCardContent>
    </HoverCard>
  );
};
