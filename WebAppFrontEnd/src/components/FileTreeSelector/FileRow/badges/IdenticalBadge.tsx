import type { DocumentItem } from "@/app/api/orgs/[orgId]/projects/[projectId]/documents/api";
import { InformationHoverCard } from "@/components/InformationHoverCard/InformationHoverCard";
import { useTranslations } from "next-intl";

export type IdenticalBadgeProps = {
  similarDocumentVersions: DocumentItem["similarDocumentVersions"];
};

export function IdenticalBadge({
  similarDocumentVersions,
}: IdenticalBadgeProps) {
  const t = useTranslations();

  if (similarDocumentVersions.length === 0) return null;

  return (
    <InformationHoverCard openDelay={100}>
      <div className="flex max-w-6xl flex-col gap-1">
        <span className="text-xs font-medium">
          {t("fileManager.similarVersions", {
            count: similarDocumentVersions.length,
          })}
        </span>
        <ul className="list-inside list-disc text-xs text-slate-600 dark:text-slate-300">
          {similarDocumentVersions.map((v, index) => (
            <li
              key={`${v.path}-${index}`}
              className="truncate"
              title={v.path ?? "(unknown path)"}
            >
              {v.path ?? "(unknown path)"}
            </li>
          ))}
        </ul>
      </div>
    </InformationHoverCard>
  );
}
