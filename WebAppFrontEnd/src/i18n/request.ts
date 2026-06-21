// src/i18n/request.ts
import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";

const SUPPORTED = ["en", "es", "fr"] as const;
type Locale = (typeof SUPPORTED)[number];

function isSupported(l: unknown): l is Locale {
  return typeof l === "string" && (SUPPORTED as readonly string[]).includes(l);
}

async function negotiateLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const fromCookie = cookieStore.get("locale")?.value;
  if (isSupported(fromCookie)) return fromCookie;

  const hdrs = await headers();
  const accept = hdrs.get("accept-language") ?? "";
  const guess = accept.split(",")[0]?.trim().slice(0, 2);
  if (isSupported(guess)) return guess;

  return "en";
}

export default getRequestConfig(async () => {
  const locale = await negotiateLocale();

  const messages = (await import(`../messages/${locale}.json`)).default;

  const formats = {
    number: {
      currency: {
        style: "currency",
        currency: locale === "fr" ? "EUR" : "USD",
      },
      compact: { notation: "compact" },
    },
  } as const;

  return {
    locale,
    messages,
    formats,
  };
});
