"use client";

import type { FieldEventIndexItem as FieldEvent } from "@/app/[org]/[project]/FieldEventLog/page";
import { useAnalytics } from "@/hooks/use-analytics";
import { useEffect } from "react";

interface FieldEventLogTrackerProps {
  org: string;
  project: string;
  fieldEvents: FieldEvent[];
}

export function FieldEventLogTracker({
  org,
  project,
  fieldEvents,
}: FieldEventLogTrackerProps) {
  const { trackCoreFeatureEvent } = useAnalytics();

  // Track when the issue log (centralized view) is viewed
  useEffect(() => {
    trackCoreFeatureEvent("issue_log_opened", {
      org,
      project,
      events_count: fieldEvents.length,
      feature_area: "field_events",
    });
  }, [trackCoreFeatureEvent, org, project, fieldEvents.length]);

  return null;
}
