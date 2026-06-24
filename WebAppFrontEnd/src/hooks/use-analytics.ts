import { usePostHog } from "posthog-js/react";
import { useRef } from "react";
import { useAnalyticsEnabled } from "../components/AnalyticsContext";

export type CoreFeatureEvent =
  | "project_chat_query_submitted"
  | "project_chat_session_started"
  | "project_chat_query_improved"
  | "project_chat_query_downloaded"
  | "project_chat_query_ai_feedback"
  | "project_documents_uploaded"
  | "project_documents_file_action"
  | "automation_created"
  | "automation_saved"
  | "automation_run_started"
  | "automation_run_completed"
  | "automation_run_results_downloaded"
  | "automation_run_deleted"
  | "issue_report_submitted"
  | "issue_report_started"
  | "issue_risk_report_viewed"
  | "issue_detail_viewed"
  | "issue_log_opened"
  | "issue_log_session_started"
  | "document_uploaded"
  | "document_indexed"
  | "rex_analysis_completed"
  | "error_occurred";

export type EventProperties = {
  org?: string;
  project?: string;
  automation_type?: string;
  automation_title?: string;
  automation_completed_on?: string;
  automation_id?: string;
  automation_run_id?: string;
  download_format?: string;

  files_count?: number;
  source?: string;

  action_type?: string;

  query_length?: number;
  response_time_ms?: number;
  comparison_type?: string;
  comparison_id?: string;
  event_id?: string;
  session_id?: string;
  feature_area?: string;
  doc_id?: string;
  doc_type?: string;
  file_size_bytes?: number;
  index_status?: string;
  issue_id?: string;
  issue_type?: string;
  citations_count?: number;
  view_id?: string;
  filters_applied?: string;
  temp_issue_id?: string;
  source_device?: string;
  time_to_submit_ms?: number;
  project_id?: string;
  project_name?: string;
  created_at?: string;
  signup_channel?: string;
  runtime_ms?: number;
  projects_count?: number;
  query_id?: string;
  response_tokens?: number;
  meaningful_action?: string;
  meaningful_action_type?: string;
  error_message?: string;
  error_type?: string;
  error_context?: string;
  [key: string]: string | number | boolean | undefined;
};

export function useAnalytics() {
  const ph = usePostHog();
  const enabled = useAnalyticsEnabled();
  const hasWarnedRef = useRef<boolean>(false);

  /**
   * Checks whether PostHog is ready to capture events.
   */
  const isPostHogReady = (): boolean => {
    const optedOut = ph?.has_opted_out_capturing?.() ?? false;
    return !optedOut;
  };

  /**
   * Track a core feature event, if analytics are enabled and PostHog is ready.
   */
  const trackCoreFeatureEvent = (
    event: CoreFeatureEvent,
    properties?: EventProperties,
  ): void => {
    if (!enabled || !isPostHogReady()) {
      if (!hasWarnedRef.current) {
        // Log only once to avoid noise.
        // Use "info" to make it easy to filter in console.
        console.info("[analytics] skipped (disabled or not ready)");
        hasWarnedRef.current = true;
      }
      return;
    }

    const timestamp = new Date().toISOString();
    const sessionId = properties?.session_id ?? ph?.get_session_id?.();

    const enriched: EventProperties = {
      ...properties,
      timestamp,
      session_id: sessionId,
    };

    try {
      ph.capture(event, enriched);
      ph.capture("meaningful_action", {
        ...enriched,
        action_type: event,
      });
    } catch (err) {
      // Avoid throwing in UI paths.
      console.error("PostHog capture failed:", err);
    }
  };

  return {
    trackCoreFeatureEvent,
    posthog: ph,
  };
}
