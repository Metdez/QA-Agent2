import { Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

type ProjectProgressCardProps = {
  completion: number;
  daysLeft: number;
  targetDate: Date;
};

function ProjectProgressCard({
  completion,
  daysLeft,
  targetDate,
}: ProjectProgressCardProps) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <div className="flex flex-col flex-1 bg-white px-6 borer-1 border-slate-100 shadow-md rounded-md w-full">
      <div className="border-b border-slate-200 py-6 gap-[10px]">
        <h2 className="font-primary font-semibold text-lg leading-tight tracking-normal align-middle">
          {t("projectProgress")}
        </h2>
      </div>
      <div className="flex flex-col gap-4 py-4 border-b border-slate-200">
        <div className="flex justify-between">
          <div className="flex flex-col gap-2">
            <p className="text-gray-600 font-primary font-normal text-xs leading-tight tracking-normal align-middle">
              {t("completedPercentage", { value: completion })}
            </p>
            <p className="text-gray-700 font-primary font-normal text-[14px] leading-tight tracking-normal align-middle">
              {t("daysLeftInProject", { count: daysLeft })}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <p className="text-gray-600 font-primary font-normal text-xs leading-tight tracking-normal align-middle">
              {t("targetCompletionDate")}
            </p>
            <div className="flex items-center text-gray-700 font-primary font-normal text-[14px] leading-tight tracking-normal align-middle gap-2">
              <Pencil className="w-[18px] h-[18px] text-[#0076BA]" />

              {/* Change date formatting */}
              {targetDate.toLocaleDateString(locale)}
            </div>
          </div>
        </div>

        {/* Change to fetch and map milestones */}
        <div className="flex flex-col rounded-md border-1 border-slate-300 gap-2 p-2 opacity-80">
          <p className="text-gray-700 font-primary font-normal text-[14px] leading-tight tracking-normal align-middle">
            {t("noProjectMilestones")}
          </p>
          <div className="flex items-center text-gray-600 font-primary font-normal text-[14px] leading-tight tracking-normal align-middle gap-2">
            {t("addMilestonesMessage")}
          </div>
        </div>
      </div>
      <div className="py-6">
        {/* Add functionality */}
        <div className="text-[#0076BA] font-primary font-normal text-sm leading-tight tracking-normal align-middle">
          {t("editMilestones")}
        </div>
      </div>
    </div>
  );
}

export default ProjectProgressCard;
