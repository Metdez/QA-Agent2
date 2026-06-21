"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useState } from "react";

export {
  clampPageToTotal,
  getEffectivePaginationPage,
  usePagination,
  usePaginationControls,
};

const clampPageToTotal = (page: number, total: number, pageSize: number) => {
  const maxPage = Math.max(1, Math.ceil(total / pageSize));
  return Math.min(Math.max(1, page), maxPage);
};

const getEffectivePaginationPage = (
  page: number,
  total: number,
  pageSize: number,
  setPage: (page: number) => void,
) => {
  const effectivePage = clampPageToTotal(page, total, pageSize);
  if (page !== effectivePage) {
    setPage(effectivePage);
  }
  return effectivePage;
};

const usePaginationControls = (resetKey: string) => {
  const [state, setState] = useState({
    resetKey,
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  if (state.resetKey !== resetKey) {
    setState({ resetKey, page: 1, pageSize: state.pageSize });
  }

  const setPage = (page: number) => {
    setState((current) => ({ ...current, page: Math.max(1, page) }));
  };

  const setPageSizeAndReset = (nextPageSize: number) => {
    setState((current) => ({
      ...current,
      pageSize: nextPageSize,
      page: 1,
    }));
  };

  return {
    page: state.page,
    setPage,
    pageSize: state.pageSize,
    setPageSize: setPageSizeAndReset,
  };
};

const usePagination = (resetKey: string, total: number) => {
  const { page, setPage, pageSize, setPageSize } =
    usePaginationControls(resetKey);
  const effectivePage = getEffectivePaginationPage(
    page,
    total,
    pageSize,
    setPage,
  );

  return {
    page: effectivePage,
    setPage,
    pageSize,
    setPageSize,
  };
};
