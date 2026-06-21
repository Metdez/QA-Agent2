"use client";

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import React from "react";
import { useDefaultLayout } from "react-resizable-panels";
import { DocumentPreview } from "./document-preview";
import { useDocumentLayoutContext } from "./document-preview-context";

type DocumentLayoutWrapperProps = {
  MainPanel: React.ReactNode;
  SidePanel?: React.ReactNode;
  className?: string;
};

const panelShell = (className?: string) =>
  cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl", className);

export const DocumentLayoutWrapper: React.FC<DocumentLayoutWrapperProps> = ({
  MainPanel,
  SidePanel,
  className,
}) => {
  const { isMobile } = useSidebar();
  const t = useTranslations();
  const {
    isDocumentPreviewOpen,
    isSidePanelOpen,
    isMainPanelOpen,
    currentFileName,
    currentPdfUrl,
    initialPage,
    provenance,
    incompatibleReason,
  } = useDocumentLayoutContext();

  const isSideOpen = isSidePanelOpen && Boolean(SidePanel);
  const isPreviewOpen = Boolean(
    isDocumentPreviewOpen && currentFileName && currentPdfUrl,
  );
  const hasRightPanel = isPreviewOpen || isSideOpen;
  const hasLeftContent = isMainPanelOpen || (isSideOpen && isPreviewOpen);
  const layoutId = isPreviewOpen
    ? "enlaye-layout-preview"
    : "enlaye-layout-side";

  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: layoutId,
    panelIds: ["left", "right"],
  });
  const layout = defaultLayout ?? { left: 50, right: 50 };

  const previewProps = isPreviewOpen
    ? {
        fileName: currentFileName!,
        src: currentPdfUrl!,
        initialPage,
        provenance,
        incompatibleReason,
      }
    : null;

  if (!hasRightPanel) {
    return (
      <div className={cn("flex min-h-0 flex-1 p-4", className)}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{MainPanel}</div>
      </div>
    );
  }

  if (isMobile) {
    return (
      <div className={cn("flex min-h-0 flex-1 flex-col gap-4 p-4", className)}>
        {isMainPanelOpen && (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {MainPanel}
          </div>
        )}
        {isSideOpen && <div className={panelShell("flex-1")}>{SidePanel}</div>}
        {previewProps && (
          <div className={panelShell("flex-1")}>
            <DocumentPreview {...previewProps} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-1 p-4", className)}>
      <ResizablePanelGroup
        key={layoutId}
        id={layoutId}
        orientation="horizontal"
        className="min-h-0 flex-1"
        defaultLayout={layout}
        onLayoutChanged={onLayoutChanged}
      >
        <ResizablePanel
          id="left"
          defaultSize={hasLeftContent ? layout.left : 0}
          minSize={hasLeftContent ? 25 : 0}
          collapsible={!hasLeftContent}
          collapsedSize={0}
          className="min-w-0"
        >
          <div className="flex h-full min-h-0 gap-4">
            {isMainPanelOpen && (
              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                {MainPanel}
              </div>
            )}
            {isSideOpen && isPreviewOpen && (
              <div className={panelShell("flex-1")}>{SidePanel}</div>
            )}
          </div>
        </ResizablePanel>

        <ResizableHandle aria-label={t("dragToResizePanel")} className="mx-4" />

        <ResizablePanel
          id="right"
          defaultSize={layout.right}
          minSize={20}
          className="min-w-0"
        >
          <div className={panelShell("h-full")}>
            {previewProps ? <DocumentPreview {...previewProps} /> : SidePanel}
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
};
