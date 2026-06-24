"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CheckIcon, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  AUTOMATION_ORDER_OPTIONS,
  type AutomationOrderKey,
} from "./automationOrdering";

export { AutomationsControlPanel };

type AutomationsControlPanelProps = {
  activeOrder: AutomationOrderKey | null;
  onOrderSelect: (key: AutomationOrderKey | null) => void;
  showViewAll?: boolean;
  onViewAll?: () => void;
};

const AutomationsControlPanel: React.FC<AutomationsControlPanelProps> = ({
  activeOrder,
  onOrderSelect,
  showViewAll = false,
  onViewAll,
}) => {
  const t = useTranslations();
  const [open, setOpen] = useState(false);

  const handleOrderClick = (key: AutomationOrderKey) => {
    onOrderSelect(activeOrder === key ? null : key);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-2"
        title={t("orderBy")}
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal className="h-4 w-4" />
      </Button>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />

        <DialogPrimitive.Content
          className={cn(
            "fixed right-4 top-16 z-50 w-72 rounded-xl border border-border/60",
            "bg-background shadow-xl",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
            "data-[state=closed]:slide-out-to-right-2 data-[state=open]:slide-in-from-right-2",
          )}
        >
          <DialogPrimitive.Title className="sr-only">
            {t("orderBy")}
          </DialogPrimitive.Title>

          <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border/60">
            <span className="text-sm font-semibold text-foreground">
              {t("orderBy")}
            </span>

            <div className="flex items-center gap-2">
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  className="cursor-pointer rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </DialogPrimitive.Close>
            </div>
          </div>

          <ul className="py-1.5">
            {AUTOMATION_ORDER_OPTIONS.map((option) => {
              const isActive = activeOrder === option.key;
              return (
                <li key={option.key}>
                  <button
                    type="button"
                    onClick={() => handleOrderClick(option.key)}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between px-4 py-2 text-sm transition-colors",
                      isActive
                        ? "text-foreground font-medium"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent/40",
                    )}
                  >
                    <span>{t(option.labelKey)}</span>
                    {isActive && <CheckIcon className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>

          {showViewAll && onViewAll && (
            <div className="border-t border-border/60 p-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => {
                  onViewAll();
                  setOpen(false);
                }}
              >
                {t("viewAll")}
              </Button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
