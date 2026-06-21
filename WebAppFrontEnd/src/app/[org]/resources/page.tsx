"use client";

import {
  ExternalLink,
  HelpCircle,
  Megaphone,
  Scale,
  ScrollText,
  Shield,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

export default function ResourcesPage() {
  const t = useTranslations("resources");

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6">
      <div className="bg-white shadow-lg rounded-lg overflow-hidden">
        <div className="bg-[#0076BA] text-white px-4 py-3 md:px-5 md:py-4">
          <h1 className="text-xl md:text-2xl font-bold">{t("title")}</h1>
          <p className="text-blue-100 text-sm mt-1">{t("description")}</p>
        </div>

        <div className="p-4 md:p-5 space-y-3">
          <div className="border border-gray-200 rounded-lg p-3 md:p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3">
              <div className="bg-blue-100 p-2 rounded-full shrink-0">
                <HelpCircle className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-semibold text-gray-800 mb-1">
                  {t("help.title")}
                </h2>
                <p className="text-gray-600 text-sm mb-2 leading-snug">
                  {t("help.description")}
                </p>
                <Link
                  href="help"
                  className="inline-flex items-center text-blue-600 hover:text-blue-800 font-medium text-sm"
                >
                  {t("help.linkText")}
                  <svg
                    className="w-4 h-4 ml-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </Link>
              </div>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-3 md:p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3">
              <div className="bg-violet-100 p-2 rounded-full shrink-0">
                <Megaphone className="w-5 h-5 text-violet-700" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-semibold text-gray-800 mb-1">
                  {t("releaseInformation.title")}
                </h2>
                <p className="text-gray-600 text-sm mb-2 leading-snug">
                  {t("releaseInformation.description")}
                </p>
                <Link
                  href="release-information"
                  className="inline-flex items-center text-violet-700 hover:text-violet-900 font-medium text-sm"
                >
                  {t("releaseInformation.linkText")}
                  <svg
                    className="w-4 h-4 ml-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </Link>
              </div>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-3 md:p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3">
              <div className="bg-amber-100 p-2 rounded-full shrink-0">
                <ScrollText className="w-5 h-5 text-amber-700" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-semibold text-gray-800 mb-1">
                  {t("changeLog.title")}
                </h2>
                <p className="text-gray-600 text-sm mb-2 leading-snug">
                  {t("changeLog.description")}
                </p>
                <Link
                  href="changelog"
                  className="inline-flex items-center text-amber-700 hover:text-amber-900 font-medium text-sm"
                >
                  {t("changeLog.linkText")}
                  <svg
                    className="w-4 h-4 ml-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </Link>
              </div>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-3 md:p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3">
              <div className="bg-indigo-100 p-2 rounded-full shrink-0">
                <Scale className="w-5 h-5 text-indigo-700" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-semibold text-gray-800 mb-1">
                  {t("eula.title")}
                </h2>
                <p className="text-gray-600 text-sm mb-2 leading-snug">
                  {t("eula.description")}
                </p>
                <Link
                  href="eula"
                  className="inline-flex items-center text-indigo-700 hover:text-indigo-900 font-medium text-sm"
                >
                  {t("eula.linkText")}
                  <svg
                    className="w-4 h-4 ml-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </Link>
              </div>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-3 md:p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3">
              <div className="bg-green-100 p-2 rounded-full shrink-0">
                <Shield className="w-5 h-5 text-green-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-semibold text-gray-800 mb-1">
                  {t("privacy.title")}
                </h2>
                <p className="text-gray-600 text-sm mb-2 leading-snug">
                  {t("privacy.description")}
                </p>
                <a
                  href="https://www.enlaye.com/legal/lprivacy-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-green-600 hover:text-green-800 font-medium text-sm"
                >
                  {t("privacy.linkText")}
                  <ExternalLink className="w-4 h-4 ml-2" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
