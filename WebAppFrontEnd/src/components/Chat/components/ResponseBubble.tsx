import styles from "@/lib/markdown.module.scss";
import { cn } from "@/lib/utils";
import React, { useCallback, useMemo } from "react";
import { getCitationAnchorClass, linkifyCitations } from "./citations";

interface ResponseBubbleProps {
  content: string;
  isSelected?: boolean;
  className?: string;
  onCitationNavigate?: (index: number) => void;
}

export const ResponseBubble: React.FC<ResponseBubbleProps> = ({
  content,
  isSelected = false,
  className = "",
  onCitationNavigate,
}) => {
  const enhancedHtml = useMemo(() => linkifyCitations(content), [content]);

  function parseAnchors(
    e: React.MouseEvent<HTMLDivElement>,
  ): number | undefined {
    const anchor = (e.target as HTMLElement)?.closest(
      `a.${getCitationAnchorClass()}`,
    ) as HTMLAnchorElement | null;
    if (!anchor) return;
    e.preventDefault();

    const idxStr = anchor.getAttribute("data-citation-index");
    return idxStr ? parseInt(idxStr, 10) : NaN;
  }

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const idx = parseAnchors(e);
      if (idx) onCitationNavigate?.(idx);
    },
    [onCitationNavigate],
  );

  return (
    <div
      className={cn(
        styles.markdown,
        styles.sidebarMarkdown,
        "w-fit max-w-screen rounded-2xl text-sidebar-foreground transition-all duration-300",
        isSelected && "border-primary bg-sidebar-accent px-4 py-2",
        className,
      )}
      onClick={handleClick}
      dangerouslySetInnerHTML={{
        __html: enhancedHtml,
      }}
    />
  );
};
