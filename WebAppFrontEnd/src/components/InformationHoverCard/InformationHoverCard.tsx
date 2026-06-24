"use client";

import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { InfoIcon } from "lucide-react";

export { InformationHoverCard };

type InformationHoverCardProps = {
  children: React.ReactNode;
  openDelay?: number;
};

const InformationHoverCard: React.FC<InformationHoverCardProps> = ({
  children,
  openDelay = 100,
}) => {
  return (
    <HoverCard openDelay={openDelay}>
      <HoverCardTrigger asChild>
        <div className="hidden md:flex">
          <Button
            variant="ghost"
            size="icon"
            className="relative p-0 text-black hover:text-black dark:text-white"
          >
            <InfoIcon className="size-5" />
            <div className="absolute right-1.5 bottom-1.5 size-2 rounded-full" />
          </Button>
        </div>
      </HoverCardTrigger>
      <HoverCardContent className="flex w-fit flex-col rounded-xl p-2">
        {children}
      </HoverCardContent>
    </HoverCard>
  );
};
