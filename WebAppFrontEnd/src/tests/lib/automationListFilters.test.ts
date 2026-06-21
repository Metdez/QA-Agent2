import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import {
  buildAutomationListResetKey,
  normalizeAutomationListFilters,
} from "@/modules/automations/automationListFilters";

describe("buildAutomationListResetKey", () => {
  it("returns a null-separated empty string when no filters are given", () => {
    expect(buildAutomationListResetKey()).toBe("\0\0");
    expect(buildAutomationListResetKey({})).toBe("\0\0");
  });

  it("serializes all three fields with null separators", () => {
    expect(
      buildAutomationListResetKey({
        search: "risk",
        rbsCategory: "cat-1",
        orderBy: "name",
      }),
    ).toBe("risk\0cat-1\0name");
  });

  it("treats missing fields as empty string", () => {
    expect(buildAutomationListResetKey({ search: "risk" })).toBe("risk\0\0");
    expect(buildAutomationListResetKey({ rbsCategory: "cat-1" })).toBe(
      "\0cat-1\0",
    );
  });

  it("treats orderBy: null as empty string", () => {
    expect(buildAutomationListResetKey({ orderBy: null })).toBe("\0\0");
  });

  it("produces different keys for different filter values", () => {
    const a = buildAutomationListResetKey({ search: "foo" });
    const b = buildAutomationListResetKey({ search: "bar" });
    expect(a).not.toBe(b);
  });
});

describe("normalizeAutomationListFilters", () => {
  it("applies default page and pageSize when not provided", () => {
    const result = normalizeAutomationListFilters({});
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(DEFAULT_PAGE_SIZE);
  });

  it("trims whitespace from search", () => {
    expect(normalizeAutomationListFilters({ search: "  risk  " }).search).toBe(
      "risk",
    );
  });

  it("converts empty/whitespace-only search to undefined", () => {
    expect(
      normalizeAutomationListFilters({ search: "" }).search,
    ).toBeUndefined();
    expect(
      normalizeAutomationListFilters({ search: "   " }).search,
    ).toBeUndefined();
  });

  it("converts falsy rbsCategory to undefined", () => {
    expect(
      normalizeAutomationListFilters({ rbsCategory: "" }).rbsCategory,
    ).toBeUndefined();
  });

  it("preserves a valid rbsCategory", () => {
    expect(
      normalizeAutomationListFilters({ rbsCategory: "cat-42" }).rbsCategory,
    ).toBe("cat-42");
  });

  it("converts orderBy: null to undefined", () => {
    expect(
      normalizeAutomationListFilters({ orderBy: null }).orderBy,
    ).toBeUndefined();
  });

  it("preserves a valid orderBy value", () => {
    expect(normalizeAutomationListFilters({ orderBy: "name" }).orderBy).toBe(
      "name",
    );
  });

  it("preserves explicit page and pageSize", () => {
    const result = normalizeAutomationListFilters({ page: 3, pageSize: 25 });
    expect(result.page).toBe(3);
    expect(result.pageSize).toBe(25);
  });

  it("returns defaults when called with undefined", () => {
    const result = normalizeAutomationListFilters(undefined);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(DEFAULT_PAGE_SIZE);
    expect(result.search).toBeUndefined();
    expect(result.rbsCategory).toBeUndefined();
    expect(result.orderBy).toBeUndefined();
  });
});
