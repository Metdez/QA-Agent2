import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AddedFileStatus } from "@/db/schema";
import { useTranslations } from "next-intl";
import React from "react";

export { StatusFilter };

const colors = {
  UPLOADING: "bg-blue-500",
  INCOMPATIBLE: "bg-amber-500",
  PROCESSING: "bg-yellow-500",
  COMPLETE: "bg-green-500",
  ERROR: "bg-red-500",
  ALL: undefined,
};

const StatusBadge: React.FC<{ status: AddedFileStatus | "ALL" }> = ({
  status,
}) => {
  const t = useTranslations();
  const color = colors[status];

  const getLabel = () => {
    if (status === "ALL") return t("allStatuses");
    const key = `fileManager.fileStatus.${status.toLowerCase()}` as const;
    return t(key);
  };

  return (
    <div className="flex items-center gap-2">
      {color && <div className={`h-2 w-2 rounded-full ${color}`} />}
      <span>{getLabel()}</span>
    </div>
  );
};

const StatusFilter: React.FC<{
  status: AddedFileStatus | undefined;
  setStatus: (value: AddedFileStatus | undefined) => void;
}> = ({ status, setStatus }) => {
  const t = useTranslations();
  const currentStatus = status ?? "ALL";

  return (
    <Select
      value={currentStatus}
      onValueChange={(value: AddedFileStatus | "ALL") =>
        setStatus(value === "ALL" ? undefined : value)
      }
    >
      <SelectTrigger
        className="w-40 cursor-pointer border-gray-500 bg-card shadow-xs"
        aria-label={t("status")}
      >
        <SelectValue>
          <StatusBadge status={currentStatus} />
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {(
          ["ALL", "PROCESSING", "INCOMPATIBLE", "COMPLETE", "ERROR"] as const
        ).map((s) => (
          <SelectItem key={s} value={s} className="cursor-pointer">
            <StatusBadge status={s} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
