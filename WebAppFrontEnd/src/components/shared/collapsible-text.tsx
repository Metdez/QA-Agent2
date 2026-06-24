"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import React, { useState } from "react";

interface CollapsibleTextProps {
  content: string;
}

export const CollapsibleText: React.FC<CollapsibleTextProps> = ({
  content,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const toggleExpansion = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(!isExpanded);
  };

  return (
    <>
      <div className={cn(!isExpanded && `line-clamp-3`)}>{content}</div>
      {content.length > 240 && (
        <Button
          variant="link"
          onClick={toggleExpansion}
          className="text-blue-500 hover:text-blue-700 p-0 text-xs min-h-0"
        >
          {isExpanded ? "Show less" : "Show more"}
        </Button>
      )}
    </>
  );
};
