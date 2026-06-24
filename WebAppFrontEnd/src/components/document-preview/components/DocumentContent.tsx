import { CardContent } from "@/components/ui/card";
import React from "react";

interface DocumentContentProps {
  children: React.ReactNode;
  containerRef: React.RefObject<HTMLDivElement | null>;
  scale?: number;
  onZoomListenersAttach?: (element: HTMLElement) => (() => void) | void;
}

export const DocumentContent = function DocumentContent({
  children,
  containerRef,
  scale = 1,
  onZoomListenersAttach,
}: DocumentContentProps) {
  React.useEffect(() => {
    const container = containerRef.current;
    if (container && onZoomListenersAttach) {
      return onZoomListenersAttach(container);
    }
  }, [containerRef, onZoomListenersAttach]);

  return (
    <CardContent
      ref={containerRef}
      className="flex h-full w-full justify-center overflow-auto p-4"
      style={{
        touchAction: "manipulation",
      }}
    >
      <div
        style={{
          transform: `scale(${scale})`,
          transformOrigin: "top center",
          transition: "transform 0.1s ease-out",
          width: scale < 1 ? `${100 / scale}%` : "100%",
        }}
      >
        {children}
      </div>
    </CardContent>
  );
};
