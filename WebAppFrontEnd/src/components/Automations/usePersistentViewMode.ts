"use client";

import { setCookie } from "@/lib/client-cookie";
import { useCallback, useState } from "react";
import type { ViewMode } from "./viewMode";

export const usePersistentViewMode = (
  cookieName: string,
  defaultMode: ViewMode,
): [ViewMode, (mode: ViewMode) => void] => {
  const [mode, setMode] = useState<ViewMode>(defaultMode);

  const setPersistedMode = useCallback(
    (next: ViewMode) => {
      setMode(next);
      setCookie(cookieName, next);
    },
    [cookieName],
  );

  return [mode, setPersistedMode];
};
