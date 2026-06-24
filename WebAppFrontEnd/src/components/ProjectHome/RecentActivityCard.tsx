import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Circle } from "lucide-react";
import { useTranslations } from "next-intl";

type RecentActivityCardProps = {};

function RecentActivityCard({}: RecentActivityCardProps) {
  const t = useTranslations();
  return (
    <div className="flex flex-col flex-1 bg-white border-1 rounded-md border-slate-100">
      <div className="flex flex-col flex-1 bg-white border-1 border-slate-100 shadow-md px-6 rounded-md">
        <div className="border-b border-slate-200 py-6 gap-[10px]">
          <h2 className="font-primary font-semibold text-lg leading-tight tracking-normal align-middle">
            {t("recentActivity")}
          </h2>
        </div>

        {/* Change to proper values and add functionality */}
        <div className="pt-4 ">
          <Select>
            <SelectTrigger className="bg-slate-200 w-[150px]">
              <SelectValue placeholder={t("viewAll")} />
            </SelectTrigger>
            <SelectContent side="bottom">
              <SelectGroup>
                <SelectLabel>Activities</SelectLabel>
                <SelectItem value="123251">Project</SelectItem>
                <SelectItem value="124111">Project</SelectItem>
                <SelectItem value="157251">Project</SelectItem>
                <SelectItem value="853251">Project</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {/*Activities list*/}
        {/* Change to fetch and map activities */}
        <div className="flex flex-col items-start px-0 py-4 gap-3 self-stretch">
          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-bold text-xs leading-4 text-slate-700">
                {t("createdProject", {
                  name: "Talha Minhas",
                  project_name: "Ontario Line (South)",
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-bold text-xs leading-4 text-slate-700">
                {t("sharedAProjectChat", { name: "Philippe Enlaye" })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-normal text-xs leading-4 text-slate-700">
                {t("newDocumentsRequireReview", { count: 2 })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2 text-gray-700" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-normal text-xs leading-4">
                {t("requestedApproval", {
                  name: "Juliette Enlaye",
                  request: "RFI #10",
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2 fill-current text-gray-700" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-normal text-xs leading-4">
                {t("automationCompleted", {
                  process: "Contract Negotiation Risk Detection",
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RecentActivityCard;
