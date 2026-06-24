"use client";

import { Card, CardFooter } from "@/components/ui/card";
import { INCOMPATIBLE_FILE_REASON } from "@/db/schema";
import saveAs from "file-saver";
import { Lock, RefreshCw, ZoomIn, ZoomOut } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PDFDocumentProxy } from "pdfjs-dist";
import React, { useEffect, useState } from "react";
import { Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Button } from "../ui/button";
import { DocumentHeader } from "./components";
import PdfSkeleton from "./components/PdfSkeleton";
import { useDocumentLayoutContext } from "./document-preview-context";
import {
  HighlightArea,
  PageChangeEvent,
  Reader,
  ReaderAPI,
  RenderPageProps,
} from "./pdf-viewer";
import { transformHighlightProps } from "./pdf-viewer/util";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

type DocumentPreviewShellProps = React.ComponentProps<typeof DocumentHeader> & {
  children: React.ReactNode;
};

const DocumentPreviewShell: React.FC<DocumentPreviewShellProps> = ({
  children,
  ...headerProps
}) => (
  <Card className="flex h-full min-h-0 w-full flex-col overflow-x-hidden">
    <DocumentHeader {...headerProps} />
    {children}
  </Card>
);

const DocumentPreviewComponent = function DocumentPreviewComponent({
  src,
  fileName,
  initialPage,
  provenance,
  incompatibleReason,
}: {
  src: string;
  fileName: string;
  initialPage?: number | number[];
  provenance?: { page: number; bounding_box: number[] | null }[];
  incompatibleReason?: string;
}) {
  const t = useTranslations();
  const [totalPages, setTotalPages] = React.useState<number>();
  const [pageNum, setPageNum] = useState(1);
  const [readerAPI, setReaderAPI] = useState<ReaderAPI | null>(null);
  const [highlightAreas, setHighlightAreas] = useState<HighlightArea[]>([]);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);

  // Recompute highlights whenever provenance or the loaded PDF changes.
  // This handles both initial load and switching between sources in the same document.
  useEffect(() => {
    if (!pdfDoc || !provenance || provenance.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHighlightAreas([]);
      return;
    }

    let cancelled = false;
    const compute = async () => {
      const areas: HighlightArea[] = [];
      for (const prov of provenance) {
        if (!prov.bounding_box || prov.bounding_box.length < 4) continue;
        // Docling stores PDF bounding boxes with bottom-left origin.
        // as_tuple() for BOTTOMLEFT returns (l, b_lower, r, t_upper) where b_lower < t_upper.
        const [l, yLower, r, yUpper] = prov.bounding_box;
        const page = await pdfDoc.getPage(prov.page);
        const viewport = page.getViewport({ scale: 1 });
        areas.push({
          pageIndex: prov.page - 1,
          left: (l / viewport.width) * 100,
          top: ((viewport.height - yUpper) / viewport.height) * 100,
          width: ((r - l) / viewport.width) * 100,
          height: ((yUpper - yLower) / viewport.height) * 100,
        });
      }
      if (!cancelled) setHighlightAreas(areas);
    };

    compute();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, provenance]);

  useEffect(() => {
    if (!readerAPI) return;

    if (highlightAreas.length > 0) {
      readerAPI.jumpToHighlightArea(highlightAreas[0]);
    } else if (initialPage) {
      const startPage = Array.isArray(initialPage)
        ? initialPage[0]
        : initialPage;
      readerAPI.jumpToPage(startPage - 1);
    }
  }, [readerAPI, highlightAreas, initialPage]);

  const onPageChange = (e: PageChangeEvent) => setPageNum(e.currentPage);

  const renderPage = (props: RenderPageProps) => {
    const pageHighlights = highlightAreas.filter(
      (h) => h.pageIndex === props.pageIndex,
    );
    return (
      <div style={{ position: "relative" }}>
        <Page {...props} />
        {pageHighlights.map((area, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              pointerEvents: "none",
              backgroundColor: "rgba(255, 255, 0, 0.3)",
              ...transformHighlightProps({
                ...area,
                rotation: (props.rotate + props.rotationAdjustment) % 360,
              }),
            }}
          />
        ))}
      </div>
    );
  };

  const onDocumentLoaded = (pdf: PDFDocumentProxy) => {
    setTotalPages(pdf.numPages);
    setPdfDoc(pdf);
  };

  const {
    isMainPanelOpen,
    isSidePanelOpen,
    openMainPanel,
    openSidePanel,
    closeMainPanel,
    closeSidePanel,
    closeDocumentPreview,
  } = useDocumentLayoutContext();

  const handleDownload = React.useCallback(async () => {
    if (!src) return;
    const downloadFilename = fileName || src.split("/").pop() || "document.pdf";
    try {
      const res = await fetch(src);
      if (!res.ok) return;
      const blob = await res.blob();
      saveAs(blob, downloadFilename);
    } catch (e) {
      console.error(e);
    }
  }, [src, fileName]);

  const [previousPanelState, setPreviousPanelState] = React.useState<{
    mainOpen: boolean;
    sideOpen: boolean;
  }>({
    mainOpen: true,
    sideOpen: false,
  });

  const handleExpand = React.useCallback(() => {
    if (isMainPanelOpen || isSidePanelOpen) {
      setPreviousPanelState({
        mainOpen: isMainPanelOpen,
        sideOpen: isSidePanelOpen,
      });
      closeMainPanel();
      closeSidePanel();
    } else {
      if (previousPanelState) {
        if (previousPanelState.mainOpen) openMainPanel();
        if (previousPanelState.sideOpen) openSidePanel();
      } else {
        openMainPanel();
      }
    }
  }, [
    isMainPanelOpen,
    isSidePanelOpen,
    closeMainPanel,
    closeSidePanel,
    openMainPanel,
    openSidePanel,
    previousPanelState,
  ]);

  const handleClose = React.useCallback(() => {
    closeDocumentPreview();
    openMainPanel();
  }, [closeDocumentPreview, openMainPanel]);

  const isPasswordProtectedLanding =
    incompatibleReason === INCOMPATIBLE_FILE_REASON.passwordProtected;

  const headerProps = {
    fileName,
    currentPage: pageNum,
    numPages: totalPages,
    onDownload: handleDownload,
    onExpand: handleExpand,
    onClose: handleClose,
  };

  if (isPasswordProtectedLanding) {
    return (
      <DocumentPreviewShell {...headerProps}>
        <div className="flex min-h-[50vh] flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
          <div className="bg-muted flex size-16 items-center justify-center rounded-full">
            <Lock className="text-muted-foreground size-8" aria-hidden />
          </div>
          <div className="max-w-md space-y-2">
            <h2 className="text-lg font-semibold tracking-tight">
              {t("documentPreviewPasswordProtectedTitle")}
            </h2>
            <p className="text-muted-foreground text-sm">
              {t("documentPreviewPasswordProtectedDescription")}
            </p>
          </div>
        </div>
      </DocumentPreviewShell>
    );
  }

  return (
    <DocumentPreviewShell {...headerProps}>
      <Reader
        file={src}
        onPageChange={onPageChange}
        onDocumentLoad={onDocumentLoaded}
        // initialScale={scale || undefined}
        initialRotation={0}
        setReaderAPI={(api: ReaderAPI) => setReaderAPI(api)}
        renderPage={renderPage}
        reactPDFDocumentProps={{ loading: <PdfSkeleton /> }}
        virtualizerOptions={{ overscan: 1 }}
      />
      <CardFooter className="flex w-full justify-end">
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom out"
            onClick={() => readerAPI?.decreaseZoom()}
            onMouseDown={(e) => e.preventDefault()}
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Reset zoom"
            onClick={() => readerAPI?.zoomFitWidth()}
            onMouseDown={(e) => e.preventDefault()}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom in"
            onClick={() => readerAPI?.increaseZoom()}
            onMouseDown={(e) => e.preventDefault()}
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
        </div>
      </CardFooter>
    </DocumentPreviewShell>
  );
};

export { DocumentPreviewComponent };
