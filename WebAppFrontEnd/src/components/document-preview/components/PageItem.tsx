"use client";

import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import React from "react";
import { Page } from "react-pdf";
import PdfSkeleton from "./PdfSkeleton";
import { PdfErrorScreen } from "./PdfErrorScreen";

interface PageItemProps {
  pageNumber: number;
  isInitialPage: boolean;
  onRefSet: (pageNum: number, el: HTMLDivElement | null) => void;
}

export const PageItem = function PageItem({
  pageNumber,
  isInitialPage,
  onRefSet,
}: PageItemProps) {
  const handleRefSet = React.useCallback(
    (el: HTMLDivElement | null) => {
      onRefSet(pageNumber, el);
    },
    [pageNumber, onRefSet],
  );

  return (
    <div
      ref={handleRefSet}
      className={cn("mb-1 flex w-full items-center justify-center", {
        "ring-primary rounded ring-2": isInitialPage,
      })}
    >
      <div className="flex flex-col items-center">
        <React.Suspense fallback={<PdfSkeleton />}>
          <Page
            pageNumber={pageNumber}
            loading={<></>}
            noData={<></>}
            error={<PdfErrorScreen />}
          />
        </React.Suspense>
        <Separator className="mt-2 w-full" />
      </div>
    </div>
  );
};
