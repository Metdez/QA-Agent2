"use client";

import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useUploads } from "@/modules/DocumentManagement/UploadsContext";
import { LoaderCircle, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

export function GlobalUploadIndicator() {
  const { uploads, activeUploadsCount, hasActiveUploads } = useUploads();
  const t = useTranslations();

  return (
    <Popover defaultOpen>
      <PopoverTrigger>
        <Upload
          className={cn(
            "size-5 text-white",
            hasActiveUploads && "animate-pulse",
          )}
        />
      </PopoverTrigger>
      <PopoverContent className="mr-1 flex max-h-[90vh] w-96 flex-col gap-5 overflow-y-auto">
        {activeUploadsCount > 0 && (
          <div className="flex items-center gap-2">
            <LoaderCircle className="text-primary size-5 animate-spin" />
            <div className="text-sm font-medium">
              {t("uploading", {
                count: activeUploadsCount,
              })}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-3 text-sm">
          {uploads
            .filter((u) => u.progress !== undefined)
            .map((u) => (
              <div key={u.id}>
                <div className="truncate">{u.file.name}</div>
                {u.error ? (
                  <div className="text-destructive mt-1 text-xs">{u.error}</div>
                ) : (
                  <Progress value={u.progress} className="mt-1" />
                )}
              </div>
            ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
