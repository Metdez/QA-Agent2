// Legacy sources explorer for automation jobs created before the new sources format.
// New jobs use a modal-based sources viewer (onViewSources) instead.

import { useTranslations } from "next-intl";

export { LegacySourcesExplorer };
export type { LegacySourceContext };

interface LegacySourceContext {
  source: string;
  section?: string;
  pages?: string[];
}

interface LegacySourcesExplorerProps {
  contexts: LegacySourceContext[];
}

const LegacySourcesExplorer: React.FC<LegacySourcesExplorerProps> = ({
  contexts,
}) => {
  const t = useTranslations();

  return (
    <details>
      <summary className="cursor-pointer text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 transition-colors">
        {t("automationResults.viewUsedSources")} ({contexts.length})
      </summary>
      <div className="mt-3 pl-4 border-l-2 border-blue-100 dark:border-slate-700">
        {contexts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {contexts.map((source, sourceIndex) => (
              <div
                key={sourceIndex}
                className="text-sm bg-gray-50 dark:bg-slate-900 p-2 rounded-md"
              >
                <div className="text-slate-600 dark:text-slate-400 font-medium">
                  {source.source}
                </div>
                {source.section && (
                  <div className="text-slate-500 dark:text-slate-500 text-xs mt-1">
                    {t("section")}: {source.section}
                  </div>
                )}
                {source.pages && source.pages.length > 0 && (
                  <div className="text-slate-500 dark:text-slate-500 text-xs mt-1">
                    {t("pages")}: {source.pages.join(", ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-500 dark:text-slate-400">
            {t("automationResults.noSourceInformationAvailable")}
          </p>
        )}
      </div>
    </details>
  );
};
