"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";

//need to make these dynamic based on actual data, hardcoding for now to get the UI in place
const RISK_COUNT = 5;
const LAST_REGISTERED = "05/11/2026";
const LAST_EDITED_BY = "Private Sky";

const RisksAndOpportunities: React.FC = () => {
  const t = useTranslations("riskRegister");
  const globalT = useTranslations();

  return (
    <div className="flex flex-col gap-6 px-8 pt-4 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-2xl font-bold">{t("title")}</h1>
          <h4 className="text-muted-foreground text-sm">
            {t("subtitle", {
              count: RISK_COUNT,
              date: LAST_REGISTERED,
              editor: LAST_EDITED_BY,
            })}
          </h4>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={globalT("filter")}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>{globalT("allStatuses")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button>
            <Plus className="h-4 w-4" /> {t("addRisk")}
          </Button>
        </div>
      </div>
    </div>
  );
};

export { RisksAndOpportunities };
