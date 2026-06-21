export type ViewMode = "list" | "grid";

/** One cookie per page so each page remembers its own layout independently. */
export const VIEW_COOKIES = {
  centerAvailable: "automations-center-available-view",
  centerOutcome: "automations-center-outcome-view",
  library: "automations-library-view",
  outcome: "automations-outcome-view",
} as const;

export const parseViewMode = (
  value: string | undefined,
  fallback: ViewMode = "list",
): ViewMode => (value === "grid" || value === "list" ? value : fallback);
