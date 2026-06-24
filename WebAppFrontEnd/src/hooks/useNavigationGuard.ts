import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";

/**
 * Guards navigation while `isDirty` is true.
 *
 * Strategy:
 *  1. Capture-phase click listener on `document` — intercepts <Link> and any
 *     <a href> click before Next.js's router handler fires.
 *  2. `history.pushState` patch — catches programmatic router.push() calls
 *     that aren't triggered by an anchor click (e.g. buttons).
 *  3. Guard history entry — when dirty, pushes a duplicate entry at the
 *     same URL so pressing Back keeps the URL identical. Next.js won't
 *     navigate (same URL = no transition), and our popstate handler shows
 *     the modal without racing Next.js's own listener.
 *  4. `beforeunload` — shows the browser's native dialog for close / refresh.
 */
export const useNavigationGuard = (isDirty: boolean) => {
  const router = useRouter();

  // Sync the prop into the ref every render, but skip once confirmNavigation
  // has fired to prevent a pending re-render from re-enabling the guard while
  // an async navigation (router.back / router.push) is in flight.
  const isDirtyRef = useRef(isDirty);
  useLayoutEffect(() => {
    isDirtyRef.current = isDirty;
  });

  // Captured during the render phase, before our pushState patch useEffect
  // runs, so it always points to the real browser pushState.  Used to push
  // the guard entry without going through our own guard check.
  const originalPushStateRef = useRef<typeof window.history.pushState | null>(
    null,
  );

  const guardPushedRef = useRef(false);

  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const [pendingBack, setPendingBack] = useState(false);

  // Reset guard lock when the caller clears isDirty (e.g. after save).
  useEffect(() => {
    if (!isDirty) guardPushedRef.current = false;
  }, [isDirty]);

  // Push a guard entry at the same URL the first time the form becomes dirty.
  // Pressing Back from the guard entry goes to the original entry (same URL),
  // so Next.js sees no URL change and stays put — our popstate handler then
  // shows the modal.
  useEffect(() => {
    if (!originalPushStateRef.current) {
      originalPushStateRef.current = window.history.pushState.bind(
        window.history,
      );
    }
  }, []);

  useEffect(() => {
    if (isDirty && !guardPushedRef.current && originalPushStateRef.current) {
      guardPushedRef.current = true;
      originalPushStateRef.current(
        { ...window.history.state, _navGuard: true },
        "",
        window.location.href,
      );
    }
  }, [isDirty]);

  // 1. Intercept <Link> / <a href> clicks before Next.js handles them.
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (!isDirtyRef.current) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0)
        return;

      const anchor = (e.target as Element).closest("a[href]");
      if (!anchor) return;

      const href = (anchor as HTMLAnchorElement).getAttribute("href");
      if (!href || href.startsWith("#")) return;

      try {
        const resolved = new URL(href, window.location.href);
        if (resolved.origin !== window.location.origin) return;

        e.preventDefault();
        e.stopPropagation();

        const target = resolved.pathname + resolved.search + resolved.hash;
        setTimeout(() => setPendingUrl(target), 0);
      } catch {
        // Malformed URL — let the browser handle it.
      }
    };

    document.addEventListener("click", handleClick, { capture: true });
    return () =>
      document.removeEventListener("click", handleClick, { capture: true });
  }, []);

  // 2. Intercept programmatic router.push() / router.replace() calls (non-click navigation).
  useEffect(() => {
    const originalPush = window.history.pushState.bind(window.history);
    const originalReplace = window.history.replaceState.bind(window.history);

    const intercept = (url: string | URL | null | undefined) => {
      // Defer to avoid "useInsertionEffect must not schedule updates" in React 19.
      setTimeout(() => setPendingUrl(String(url)), 0);
    };

    window.history.pushState = function (
      state: unknown,
      unused: string,
      url?: string | URL | null,
    ) {
      if (isDirtyRef.current && url != null) {
        intercept(url);
        return;
      }
      originalPush(state, unused, url);
    };

    window.history.replaceState = function (
      state: unknown,
      unused: string,
      url?: string | URL | null,
    ) {
      if (isDirtyRef.current && url != null) {
        intercept(url);
        return;
      }
      originalReplace(state, unused, url);
    };

    return () => {
      window.history.pushState = originalPush;
      window.history.replaceState = originalReplace;
    };
  }, []);

  // 3. Popstate handler for browser Back/Forward button.
  //    No capture trick needed — the guard entry keeps the URL identical, so
  //    Next.js doesn't start a transition and there's nothing to race against.
  useEffect(() => {
    const handlePopState = () => {
      if (!isDirtyRef.current) return;
      // The guard entry absorbed the Back press; URL is still the current page.
      setTimeout(() => setPendingBack(true), 0);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // 4. Native browser dialog for close / refresh.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  /** User confirmed leaving — navigate to the intercepted destination. */
  const confirmNavigation = useCallback(() => {
    isDirtyRef.current = false;
    guardPushedRef.current = false;
    if (pendingBack) {
      setPendingBack(false);
      router.back();
    } else if (pendingUrl) {
      const url = pendingUrl;
      setPendingUrl(null);
      router.push(url);
    }
  }, [pendingBack, pendingUrl, router]);

  /** User chose to stay — dismiss modal and restore the guard buffer. */
  const cancelNavigation = useCallback(() => {
    setPendingUrl(null);
    setPendingBack(false);
    // Re-push the guard entry so the next Back press is intercepted again.
    if (isDirtyRef.current && originalPushStateRef.current) {
      originalPushStateRef.current(
        { ...window.history.state, _navGuard: true },
        "",
        window.location.href,
      );
    }
  }, []);

  return {
    showGuard: pendingUrl !== null || pendingBack,
    confirmNavigation,
    cancelNavigation,
  };
};
