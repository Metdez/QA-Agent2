"use client";

import { WrenchScrewdriverIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";

export default function SharedFeaturePage({ org }: { org: string }) {
  const t = useTranslations();

  const features = [
    "teamCollaboration",
    "realTimeUpdates",
    "permissionControls",
    "versionHistory",
  ] as const;

  return (
    <div className="flex flex-col items-center p-6 text-center">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8 flex justify-center">
          <div className="bg-blue-100 dark:bg-blue-900/30 p-6 rounded-full">
            <WrenchScrewdriverIcon className="h-16 w-16 text-blue-600 dark:text-blue-400" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mb-4">
          {t("sharedPage.title")}
        </h1>

        <div className="space-y-6 text-slate-600 dark:text-slate-300">
          <p className="text-lg">{t("sharedPage.intro", { orgName: org })}</p>

          <div className="grid md:grid-cols-2 gap-6 mt-8">
            {features.map((key) => (
              <div
                key={key}
                className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-xs border border-slate-200 dark:border-slate-700"
              >
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-2">
                  {t(`sharedPage.features.${key}.title`)}
                </h3>
                <p>{t(`sharedPage.features.${key}.description`)}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700">
            <p className="italic">{t("sharedPage.footer")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
