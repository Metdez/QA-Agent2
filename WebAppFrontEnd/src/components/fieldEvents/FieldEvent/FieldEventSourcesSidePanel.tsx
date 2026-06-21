"use client";

import { getFieldEventContexts } from "@/app/api/orgs/[orgId]/projects/[projectId]/field-events/api";
import {
  SourcesPanel,
  SourcesPanelData,
} from "@/components/Chat/projectChat/SourcesPanel";
import { useDocumentLayoutContext } from "@/components/document-preview/document-preview-context";
import { useSidebar } from "@/components/ui/sidebar";
import { useQuery } from "@tanstack/react-query";
import React, { useMemo } from "react";
import { useFieldEventSourcesState } from "./FieldEventSourcesState";

const EMPTY_SOURCES: SourcesPanelData = {
  usedSources: [],
  selectedSources: [],
};
const PER_QUERY_KEY_PREFIX = "per_query:";

export const FieldEventSourcesSidePanel: React.FC<{
  orgId: string;
  projectId: string;
  eventId: string;
}> = ({ orgId, projectId, eventId }) => {
  const {
    activeSourcesKey,
    setActiveSourcesKey,
    autoCollapsedSidebar,
    setAutoCollapsedSidebar,
  } = useFieldEventSourcesState();
  const { closeSidePanel, closeMainPanel, openSidePanel, handleDocumentOpen } =
    useDocumentLayoutContext();
  const { isMobile, setOpen } = useSidebar();

  const { data: contexts } = useQuery({
    queryKey: ["fieldEventContexts", orgId, projectId, eventId],
    queryFn: () => getFieldEventContexts(orgId, projectId, eventId),
  });

  const sidePanelData = useMemo(() => {
    if (!contexts || !activeSourcesKey) return EMPTY_SOURCES;
    if (activeSourcesKey === "next_steps")
      return contexts.nextSteps ?? EMPTY_SOURCES;

    if (!activeSourcesKey.startsWith(PER_QUERY_KEY_PREFIX))
      return EMPTY_SOURCES;

    const queryId = activeSourcesKey.slice(PER_QUERY_KEY_PREFIX.length);
    return contexts.perQuery[queryId] ?? EMPTY_SOURCES;
  }, [activeSourcesKey, contexts]);

  return (
    <div className="flex flex-col flex-[1_0_0] min-h-0 [&>*]:!h-full [&>*]:!w-full">
      <SourcesPanel
        data={sidePanelData}
        onDocumentClick={async (ctx) => {
          closeMainPanel();
          if (isMobile) closeSidePanel();
          else openSidePanel();
          await handleDocumentOpen({
            documentId: ctx.documentId,
            versionId: ctx.versionId,
            fileName: ctx.fileName,
            initialPages: ctx.pages,
            provenance: ctx.provenance,
          });
        }}
        onClose={() => {
          closeSidePanel();
          setActiveSourcesKey(null);
          if (autoCollapsedSidebar) {
            setOpen(true);
            setAutoCollapsedSidebar(false);
          }
        }}
      />
    </div>
  );
};
