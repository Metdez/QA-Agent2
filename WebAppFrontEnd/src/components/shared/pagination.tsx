"use client";

import { getPaginationRange, PAGE_SIZE_OPTIONS } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

export { Pagination, pinnedPaginationSectionClass };

type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions?: readonly number[];
  hideWhenEmpty?: boolean;
  pinned?: boolean;
  className?: string;
};

const pinnedPaginationSectionClass =
  "flex min-h-[calc(100dvh-var(--header-height)-3rem)] flex-col gap-4";

const Pagination: React.FC<PaginationProps> = ({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  hideWhenEmpty = true,
  pinned = false,
  className,
}) => {
  const t = useTranslations();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const { start, end } = getPaginationRange({ page, pageSize, total });
  const canGoPrevious = page > 1;
  const canGoNext = page < totalPages;

  if (hideWhenEmpty && total === 0) {
    return null;
  }

  const controls = (
    <>
      <div className="flex items-center gap-2">
        <span>{t("rowsPerPage")} :</span>
        <label className="relative inline-flex items-center">
          <select
            value={pageSize}
            onChange={(event) => {
              onPageSizeChange(Number(event.target.value));
            }}
            className="cursor-pointer appearance-none bg-transparent pr-5 text-sm text-slate-700 outline-none"
            aria-label={t("rowsPerPage")}
          >
            {pageSizeOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute right-0 h-3 w-3 text-slate-700"
          />
        </label>
      </div>

      <span>{t("paginationRange", { start, end, total })}</span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={!canGoPrevious}
          className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={t("previousPage")}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={!canGoNext}
          className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={t("nextPage")}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </>
  );

  if (pinned) {
    return (
      <div
        className={cn(
          "sticky bottom-0 z-10 mt-auto flex w-full shrink-0 justify-end border-t border-border/60 bg-background/95 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80",
          className,
        )}
      >
        <div className="flex w-fit items-center gap-6 px-4 text-sm text-slate-700">
          {controls}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "ml-auto flex w-fit items-center gap-6 self-end px-4 py-3 text-sm text-slate-700",
        className,
      )}
    >
      {controls}
    </div>
  );
};
