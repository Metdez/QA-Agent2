import { escapeLikePattern } from "@/lib/db/textSimilarity";

describe("escapeLikePattern", () => {
  it("returns plain strings unchanged", () => {
    expect(escapeLikePattern("risk report")).toBe("risk report");
    expect(escapeLikePattern("")).toBe("");
  });

  it("escapes percent wildcards", () => {
    expect(escapeLikePattern("100% done")).toBe("100\\% done");
  });

  it("escapes underscore wildcards", () => {
    expect(escapeLikePattern("my_automation")).toBe("my\\_automation");
  });

  it("escapes backslashes", () => {
    expect(escapeLikePattern("a\\b")).toBe("a\\\\b");
  });

  it("escapes every occurrence", () => {
    expect(escapeLikePattern("%_%")).toBe("\\%\\_\\%");
  });
});
