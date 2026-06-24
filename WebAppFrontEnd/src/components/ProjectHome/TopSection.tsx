"use client";

import { Project } from "@/db";
import { SectionHeader } from "@/components/shared/section-header";
import { useTranslations } from "next-intl";

type TopSectionProps = {
  project: Project;
};

function TopSection({ project }: TopSectionProps) {
  const t = useTranslations();

  return (
    <div className="flex w-full flex-col justify-between pt-4 md:flex-row md:pt-0">
      <div className="flex min-h-[140px] items-center md:flex-2 md:flex-row">
        <SectionHeader
          title={t("welcome", { name: project.name })}
          subtitle={t("projectHomeSubtitle")}
          className="space-y-4"
        />
      </div>

      {/* Add functionality */}
      {/* <div className="flex flex-1 justify-end">
        <Button
          size="lg"
          className="flex w-48 items-center gap-4 border-1 border-gray-300 bg-slate-100 shadow-md"
        >
          <div className="flex items-center gap-2 px-4 py-2">
            <Settings2 className="h-5 w-5 text-gray-700" />
            <p className="text-3 text-gray-700">{t("projectSettingsButton")}</p>
          </div>
        </Button>
      </div> */}
    </div>
  );
}

export default TopSection;
