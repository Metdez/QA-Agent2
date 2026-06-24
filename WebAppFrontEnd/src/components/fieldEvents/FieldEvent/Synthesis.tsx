"use client";

import { ViewSourcesButton } from "@/components/Chat/projectChat";
import { useDocumentLayoutContext } from "@/components/document-preview/document-preview-context";
import { Expandable } from "@/components/expandable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSidebar } from "@/components/ui/sidebar";
import { useAnalytics } from "@/hooks/use-analytics";
import { FileText, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Markdown } from "../../Markdown";
import { chatWithFieldEvent } from "../chatWithFieldEvent";
import type { Analysis, FieldEventData, Project } from "./FieldEvent";
import { useFieldEventSourcesState } from "./FieldEventSourcesState";

export { Synthesis };

const Synthesis = ({
  event,
  project,
  analysis,
  org,
}: {
  event: FieldEventData;
  project: Project;
  org: { id: string };
  analysis: Analysis;
}) => {
  const t = useTranslations("fieldEvents.synthesis");
  const { synthesis, perQuery, nextSteps } = analysis;
  const { trackCoreFeatureEvent } = useAnalytics();
  const { openSidePanel, closeSidePanel, closeMainPanel } =
    useDocumentLayoutContext();
  const { isMobile, open, setOpen } = useSidebar();
  const {
    activeSourcesKey,
    setActiveSourcesKey,
    autoCollapsedSidebar,
    setAutoCollapsedSidebar,
  } = useFieldEventSourcesState();
  const isSourcesPanelActive = activeSourcesKey !== null;

  // Track when the risk report is viewed
  useEffect(() => {
    trackCoreFeatureEvent("issue_risk_report_viewed", {
      org: event.orgId,
      project: project.name,
      event_id: event.id,
      feature_area: "field_events",
    });
  }, [trackCoreFeatureEvent, org.id, project.name, event.id, event.orgId]);

  const handleGoToChat = async () => {
    // Track issue report start before going to chat
    trackCoreFeatureEvent("issue_report_started", {
      org: org.id,
      project: project.name,
      event_id: event.id,
      feature_area: "field_events",
    });

    await chatWithFieldEvent({ fieldEventId: event.id });
  };

  const onViewSources = (key: string) => {
    if (isSourcesPanelActive && activeSourcesKey === key) {
      closeSidePanel();
      setActiveSourcesKey(null);
      if (autoCollapsedSidebar) {
        setOpen(true);
        setAutoCollapsedSidebar(false);
      }
      return;
    }

    if (!isMobile && open) {
      setOpen(false);
      setAutoCollapsedSidebar(true);
    }

    setActiveSourcesKey(key);
    openSidePanel();
    if (isMobile) closeMainPanel();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2.5">
        <FileText className="h-5 w-5" />
        <CardTitle className="text-lg font-semibold">{t("title")}</CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {synthesis && (
          <Markdown className="rounded-lg border border-gray-300 p-4">
            {synthesis}
          </Markdown>
        )}

        {nextSteps && (
          <Expandable title={t("detailedNextSteps")}>
            <Markdown className="mb-2">{nextSteps.response}</Markdown>
            <ViewSourcesButton
              onClick={() => onViewSources("next_steps")}
              active={isSourcesPanelActive && activeSourcesKey === "next_steps"}
            />
          </Expandable>
        )}

        {perQuery && perQuery.length > 0 && (
          <Expandable
            title={t("suggestedDeepDiveTitle")}
            subtitle={t("questionCountSubtitle", {
              count: perQuery.length,
            })}
          >
            <div className="space-y-6">
              {perQuery.map((item) => (
                <div key={item.id} className="space-y-2">
                  <div className="text-sm font-semibold">{item.query}</div>
                  <div className="space-y-2 pl-4">
                    <Markdown className="mb-2">{item.response}</Markdown>
                    <ViewSourcesButton
                      onClick={() => onViewSources(`per_query:${item.id}`)}
                      active={
                        isSourcesPanelActive &&
                        activeSourcesKey === `per_query:${item.id}`
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </Expandable>
        )}

        <div className="flex justify-center">
          <Button
            onClick={handleGoToChat}
            className="flex items-center gap-4 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <MessageCircle className="h-5 w-5" />
            {t("fieldEventChat")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
