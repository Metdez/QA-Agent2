"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";

export function StatusFilter() {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentStatus = searchParams.get("status") || "all";

  const statusOptions = [
    { value: "all", label: t("allStatuses") },
    { value: "DRAFT", label: "Draft" },
    { value: "OPEN", label: "Open" },
    { value: "CLOSED", label: "Closed" },
  ];

  const handleStatusChange = (status: string) => {
    const params = new URLSearchParams(searchParams);

    if (status === "all") {
      params.delete("status");
    } else {
      params.set("status", status);
    }

    router.push(`?${params.toString()}`);
  };

  return (
    <Select value={currentStatus} onValueChange={handleStatusChange}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={t("filterByStatus")} />
      </SelectTrigger>
      <SelectContent>
        {statusOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
