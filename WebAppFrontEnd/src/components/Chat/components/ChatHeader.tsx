"use client";

import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

export { ChatHeader };

interface ChatHeaderProps {
  text: string;
  bgColor?: string;
}

function ChatHeader({ text, bgColor }: ChatHeaderProps) {
  const { isMobile } = useSidebar();

  return (
    <div
      className={cn(
        "rounded-t-lg mb-4",
        !isMobile && `${bgColor} ${bgColor ? "text-white" : ""}`,
      )}
    >
      <h1 className="text-3xl font-semibold md:pl-3 my-2">{text}</h1>
    </div>
  );
}
