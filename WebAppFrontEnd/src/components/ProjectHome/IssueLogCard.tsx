import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Circle, View } from "lucide-react";
import { useTranslations } from "next-intl";

type IssueLogCardProps = {};

function IssueLogCard({}: IssueLogCardProps) {
  const t = useTranslations();
  return (
    <div className="flex flex-col flex-1 bg-white border-1 rounded-md border-slate-100">
      <div className="flex flex-col flex-1 bg-white border-1 border-slate-100 shadow-md px-6 rounded-md">
        <div className="border-b border-slate-200 py-6 gap-[10px]">
          <h2 className="font-primary font-semibold text-lg leading-tight tracking-normal align-middle">
            {t("fieldEventLog")}
          </h2>
        </div>

        {/* Change to proper values and add functionality*/}
        <div className="pt-4 ">
          <Select>
            <SelectTrigger className="bg-slate-200 w-[150px]">
              <SelectValue placeholder={t("viewAll")} />
            </SelectTrigger>
            <SelectContent side="bottom">
              <SelectGroup>
                <SelectLabel>{t("issues")}</SelectLabel>
                <SelectItem value="123251">Project</SelectItem>
                <SelectItem value="124111">Project</SelectItem>
                <SelectItem value="157251">Project</SelectItem>
                <SelectItem value="853251">Project</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {/*Issues list*/}
        {/* Change to fetch and map issues */}
        <div className="flex flex-col items-start px-0 py-4 gap-3 self-stretch">
          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-bold text-xs leading-4 text-slate-700">
                {t("loggedANewIssue", {
                  name: "Mark Enlaye",
                  issue: "Safety Harness Violation",
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-bold text-xs leading-4 text-slate-700">
                {t("addedAsWatcher", {
                  name: "Sam Enlaye",
                  issue: "Safety Harness Violation",
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-normal text-xs leading-4 text-slate-700">
                {t("newPriorityIssues", { count: 2, priority: "high" })}
              </p>
              <div className="flex items-center gap-1">
                <View className="w-4 h-4 text-[#0076BA]" />
                <p className="font-geist font-bold text-[10px] leading-[13px] text-[#0076BA]">
                  {t("view")}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2 fill-current text-gray-700" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-normal text-xs leading-4 text-blue-600">
                {t("priorityChanged", {
                  issue: "Procedural Code Concern",
                  priority: "Low",
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Circle className="w-2 h-2 fill-current text-gray-700" />
            <div className="flex flex-col items-start gap-1 w-full">
              <p className="font-geist font-normal text-xs leading-4 text-blue-600">
                {t("statusChange", {
                  issue: "Client Requirements Change",
                  name: "Juliette Enlaye",
                  status: "Completed",
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default IssueLogCard;
