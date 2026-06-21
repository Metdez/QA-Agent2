"use client";

import SearchInput from "@/components/shared/search-input";
import { cn } from "@/lib/utils";
import { Bars3Icon, Squares2X2Icon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import React from "react";
import { AutomationsControlPanel } from "./AutomationsControlPanel";
import type { AutomationOrderKey } from "./automationOrdering";
import type { ViewMode } from "./viewMode";

export { AutomationsToolbar };

const AutomationsToolbar: React.FC<{
  showSearch?: boolean;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  showViewAll?: boolean;
  onViewAll?: () => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  activeOrder: AutomationOrderKey | null;
  onOrderSelect: (key: AutomationOrderKey | null) => void;
  showOrderControl?: boolean;
  children?: React.ReactNode;
}> = ({
  showSearch = false,
  searchTerm,
  setSearchTerm,
  showViewAll = false,
  onViewAll,
  viewMode,
  setViewMode,
  activeOrder,
  onOrderSelect,
  showOrderControl = true,
  children,
}) => {
  const t = useTranslations();

  return (
    <div className="flex items-center gap-2">
      {children}
      {showSearch && (
        <div className="w-64">
          <SearchInput
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            placeholder={t("searchAutomations")}
          />
        </div>
      )}
      <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
      {showOrderControl && (
        <AutomationsControlPanel
          activeOrder={activeOrder}
          onOrderSelect={onOrderSelect}
          showViewAll={showViewAll}
          onViewAll={onViewAll}
        />
      )}
    </div>
  );
};

const ViewModeToggle: React.FC<{
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
}> = ({ viewMode, setViewMode }) => {
  const t = useTranslations();

  return (
    <div className="flex h-8 items-center gap-0.5 rounded-md border bg-card p-0.5 shadow-xs dark:border-input dark:bg-input/30">
      <button
        type="button"
        onClick={() => setViewMode("grid")}
        className={cn(
          "cursor-pointer rounded p-1.5 transition-colors",
          viewMode === "grid"
            ? "bg-sky-700 text-white"
            : "text-muted-foreground hover:text-foreground",
        )}
        title={t("gridView")}
        aria-label={t("gridView")}
      >
        <Squares2X2Icon className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setViewMode("list")}
        className={cn(
          "cursor-pointer rounded p-1.5 transition-colors",
          viewMode === "list"
            ? "bg-sky-700 text-white"
            : "text-muted-foreground hover:text-foreground",
        )}
        title={t("listView")}
        aria-label={t("listView")}
      >
        <Bars3Icon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
