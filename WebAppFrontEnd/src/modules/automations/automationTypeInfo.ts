"use client";

import { automationType } from "@/db/schema";
import { useTranslations } from "next-intl";

export { buildAutomationTypeInfo };

function buildAutomationTypeInfo(
  translate: (key: string) => string,
  keys: readonly string[] = automationType.enumValues,
) {
  const displayMap = Object.fromEntries(
    keys.map((key) => [key, translate(key)]),
  ) as Record<string, string>;

  const keyMap = Object.fromEntries(
    Object.entries(displayMap).map(([k, v]) => [v, k]),
  ) as Record<string, string>;

  return { displayMap, keyMap };
}

export function useAutomationTypeInfo(prefix?: string) {
  const t = useTranslations(prefix);
  return buildAutomationTypeInfo((k) => t(k));
}
