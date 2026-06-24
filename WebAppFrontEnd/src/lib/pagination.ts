export {
  DEFAULT_PAGE_SIZE,
  getPaginationRange,
  isPaginatedRequest,
  PAGE_SIZE_OPTIONS,
  resolvePagination,
  VALID_PAGE_SIZES,
};
export type { PaginationParams, ResolvedPagination };

const DEFAULT_PAGE_SIZE = 10;

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

const VALID_PAGE_SIZES = [3, ...PAGE_SIZE_OPTIONS] as const;

type PageSize = (typeof VALID_PAGE_SIZES)[number];

type PaginationParams = {
  page?: number;
  pageSize?: number;
};

type ResolvedPagination = {
  page: number;
  pageSize: PageSize;
  offset: number;
};

const isPaginatedRequest = (params?: PaginationParams) =>
  params?.page !== undefined || params?.pageSize !== undefined;

const resolvePagination = (
  params?: PaginationParams,
): ResolvedPagination | undefined => {
  if (!isPaginatedRequest(params)) {
    return undefined;
  }

  const page = Math.max(1, params?.page ?? 1);
  const requestedPageSize = params?.pageSize ?? DEFAULT_PAGE_SIZE;
  const pageSize = VALID_PAGE_SIZES.includes(requestedPageSize as PageSize)
    ? (requestedPageSize as PageSize)
    : DEFAULT_PAGE_SIZE;

  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
};

const getPaginationRange = ({
  page,
  pageSize,
  total,
}: {
  page: number;
  pageSize: number;
  total: number;
}) => {
  if (total === 0) {
    return { start: 0, end: 0 };
  }

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return { start, end };
};
