"use client";

import { createContext, useContext } from "react";

type AnalyticsContextValue = {
  enabled: boolean;
};

const AnalyticsContext = createContext<AnalyticsContextValue | null>(null);

interface AnalyticsProviderProps {
  children: React.ReactNode;
  enabled: boolean;
}

/**
 * Provides a global "enabled" switch for analytics.
 * When disabled, all tracking hooks/components should no-op.
 */
export function AnalyticsProvider({
  children,
  enabled,
}: AnalyticsProviderProps) {
  return (
    <AnalyticsContext.Provider value={{ enabled }}>
      {children}
    </AnalyticsContext.Provider>
  );
}

/**
 * Access the analytics enabled flag.
 */
export function useAnalyticsEnabled(): boolean {
  const ctx = useContext(AnalyticsContext);
  return Boolean(ctx?.enabled);
}
