import {
  clampPageToTotal,
  getEffectivePaginationPage,
} from "@/hooks/use-pagination";
import {
  DEFAULT_PAGE_SIZE,
  getPaginationRange,
  resolvePagination,
} from "@/lib/pagination";

describe("clampPageToTotal", () => {
  it("returns the page unchanged when within range", () => {
    expect(clampPageToTotal(2, 100, 10)).toBe(2);
  });

  it("clamps to the last page when page exceeds total pages", () => {
    expect(clampPageToTotal(5, 30, 10)).toBe(3);
  });

  it("clamps to 1 when page is below 1", () => {
    expect(clampPageToTotal(0, 100, 10)).toBe(1);
    expect(clampPageToTotal(-3, 100, 10)).toBe(1);
  });

  it("returns 1 when total is 0 (no pages exist yet)", () => {
    expect(clampPageToTotal(1, 0, 10)).toBe(1);
    expect(clampPageToTotal(5, 0, 10)).toBe(1);
  });

  it("returns 1 for the exact last page", () => {
    expect(clampPageToTotal(3, 30, 10)).toBe(3);
  });
});

describe("getEffectivePaginationPage", () => {
  it("returns page and does not call setPage when already in range", () => {
    const setPage = jest.fn();
    expect(getEffectivePaginationPage(2, 100, 10, setPage)).toBe(2);
    expect(setPage).not.toHaveBeenCalled();
  });

  it("returns clamped page and calls setPage when page exceeds total", () => {
    const setPage = jest.fn();
    expect(getEffectivePaginationPage(5, 30, 10, setPage)).toBe(3);
    expect(setPage).toHaveBeenCalledWith(3);
  });

  it("returns 1 and calls setPage when total is 0", () => {
    const setPage = jest.fn();
    expect(getEffectivePaginationPage(3, 0, 10, setPage)).toBe(1);
    expect(setPage).toHaveBeenCalledWith(1);
  });
});

describe("resolvePagination", () => {
  it("returns undefined when no params are provided", () => {
    expect(resolvePagination()).toBeUndefined();
    expect(resolvePagination({})).toBeUndefined();
  });

  it("resolves with defaults when only page is provided", () => {
    const result = resolvePagination({ page: 2 });
    expect(result).toEqual({
      page: 2,
      pageSize: DEFAULT_PAGE_SIZE,
      offset: DEFAULT_PAGE_SIZE,
    });
  });

  it("resolves with defaults when only pageSize is provided", () => {
    const result = resolvePagination({ pageSize: 25 });
    expect(result).toEqual({ page: 1, pageSize: 25, offset: 0 });
  });

  it("calculates offset correctly", () => {
    expect(resolvePagination({ page: 3, pageSize: 25 })).toEqual({
      page: 3,
      pageSize: 25,
      offset: 50,
    });
  });

  it("clamps page to 1 when page < 1", () => {
    const result = resolvePagination({ page: 0, pageSize: 10 });
    expect(result?.page).toBe(1);
    expect(result?.offset).toBe(0);
  });

  it("falls back to DEFAULT_PAGE_SIZE for an invalid pageSize", () => {
    const result = resolvePagination({ page: 1, pageSize: 7 });
    expect(result?.pageSize).toBe(DEFAULT_PAGE_SIZE);
  });

  it("accepts all valid page size options", () => {
    for (const size of [10, 25, 50, 100]) {
      expect(resolvePagination({ pageSize: size })?.pageSize).toBe(size);
    }
  });
});

describe("getPaginationRange", () => {
  it("returns {start: 0, end: 0} when total is 0", () => {
    expect(getPaginationRange({ page: 1, pageSize: 10, total: 0 })).toEqual({
      start: 0,
      end: 0,
    });
  });

  it("returns 1-based start/end for the first page", () => {
    expect(getPaginationRange({ page: 1, pageSize: 10, total: 35 })).toEqual({
      start: 1,
      end: 10,
    });
  });

  it("caps end at total on the last partial page", () => {
    expect(getPaginationRange({ page: 4, pageSize: 10, total: 35 })).toEqual({
      start: 31,
      end: 35,
    });
  });

  it("returns correct range for a full middle page", () => {
    expect(getPaginationRange({ page: 2, pageSize: 10, total: 35 })).toEqual({
      start: 11,
      end: 20,
    });
  });

  it("returns 1-end when total exactly fills one page", () => {
    expect(getPaginationRange({ page: 1, pageSize: 10, total: 10 })).toEqual({
      start: 1,
      end: 10,
    });
  });
});
