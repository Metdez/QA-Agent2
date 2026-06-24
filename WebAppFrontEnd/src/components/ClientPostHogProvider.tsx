"use client";

import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { PostHogProvider as PHProvider } from "posthog-js/react";
import { useEffect } from "react";
import { AnalyticsProvider } from "./AnalyticsContext";

export type PostHogUserData = {
  id: string;
  email: string | null;
};

interface ClientPostHogProviderProps {
  children: React.ReactNode;
  postHogKey: string;
  userData: PostHogUserData;
}

/**
 * Boots PostHog SDK only on the client and tracks $pageview on route changes.
 */
export default function ClientPostHogProvider({
  children,
  postHogKey,
  userData,
}: ClientPostHogProviderProps) {
  const { id: distinctId, email } = userData;

  useEffect(() => {
    posthog.init(postHogKey, {
      api_host: "/ph-capture",
      person_profiles: "identified_only",
      capture_pageview: false, // manual pageview below
    });
    posthog.identify(distinctId, {});
    return () => {
      try {
        posthog.opt_out_capturing();
        posthog.reset();
      } catch {
        // ignore
      }
    };
  }, [postHogKey, distinctId, email]);

  return (
    <AnalyticsProvider enabled={true}>
      <PHProvider client={posthog}>
        <Pageview />
        {children}
      </PHProvider>
    </AnalyticsProvider>
  );
}

/** Tracks $pageview on navigation changes. */
function Pageview() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname) return;
    const qs = searchParams.toString();
    const url = qs
      ? `${window.origin}${pathname}?${qs}`
      : `${window.origin}${pathname}`;
    posthog.capture("$pageview", { $current_url: url });
  }, [pathname, searchParams]);

  return null;
}
