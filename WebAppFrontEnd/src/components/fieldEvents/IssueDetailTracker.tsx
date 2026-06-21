"use client";

import { useAnalytics } from "@/hooks/use-analytics";
import { useEffect } from "react";

interface IssueDetailTrackerProps {
  eventId: string;
  projectId: string;
  eventType: string;
}

export function IssueDetailTracker({
  eventId,
  projectId,
  eventType,
}: IssueDetailTrackerProps) {
  const { trackCoreFeatureEvent } = useAnalytics();

  useEffect(() => {
    // Track issue detail view
    trackCoreFeatureEvent("issue_detail_viewed", {
      project: projectId,
      issue_id: eventId,
      issue_type: eventType,
      feature_area: "field_events",
    });
  }, [trackCoreFeatureEvent, eventId, projectId, eventType]);

  return null; // This component only tracks, doesn't render anything
}
