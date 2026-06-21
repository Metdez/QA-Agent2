"use client";

import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";

type Lang = { code: "en" | "fr" | "es"; label: string; flag: string };
type LanguageSelectorProps = {
  className?: string;
  showLabel?: boolean;
  triggerClassName?: string;
};

const OPTIONS: Lang[] = [
  { code: "en", label: "EN", flag: "https://flagcdn.com/w40/us.png" },
  { code: "fr", label: "FR", flag: "https://flagcdn.com/w40/fr.png" },
  { code: "es", label: "ES", flag: "https://flagcdn.com/w40/es.png" },
];

export default function LanguageSelector({
  className,
  showLabel = false,
  triggerClassName,
}: LanguageSelectorProps) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations();
  const selectedLanguage =
    OPTIONS.find((option) => option.code === locale) ?? OPTIONS[0];

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // close on outside click
  useEffect(() => {
    function handleClickOutside(ev: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(ev.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function setLocale(next: Lang["code"]) {
    await fetch("/api/set-locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    });
    setIsOpen(false);
    router.refresh();
  }

  return (
    <div className={cn("relative", className)} ref={dropdownRef}>
      <Button
        size={showLabel ? "sm" : "icon"}
        onClick={() => setIsOpen(!isOpen)}
        variant="ghost"
        className={cn(
          "cursor-pointer text-white transition-colors hover:bg-accent/50 hover:text-white",
          triggerClassName,
        )}
        aria-label={t("selectLanguage")}
      >
        {/* globe icon */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="size-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418"
          />
        </svg>
        {showLabel && (
          <span className="ml-2">
            {t("selectLanguage")}: {selectedLanguage.label}
          </span>
        )}
      </Button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-32 bg-white dark:bg-[#2d2d2d] rounded-md shadow-lg py-1 z-50">
          {OPTIONS.map((opt) => (
            <button
              key={opt.code}
              onClick={() => setLocale(opt.code)}
              className={`flex items-center w-full text-left px-4 py-2 text-sm ${
                locale === opt.code
                  ? "bg-gray-100 dark:bg-[#363636] text-[#0076BA] font-medium"
                  : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#363636]"
              }`}
            >
              <img
                src={opt.flag}
                alt={`${opt.code} flag`}
                className="w-5 h-3 mr-2 object-cover"
              />
              {opt.label}
              {locale === opt.code && (
                <svg
                  className="ml-auto h-4 w-4 text-[#0076BA]"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
