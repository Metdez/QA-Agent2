import {
  canPublishTopics,
  hasContent,
  normalizeToTopics,
} from "./automationTopics";

describe("normalizeToTopics", () => {
  it("passes through the new topics document, coercing missing fields", () => {
    const { topics } = normalizeToTopics({
      topics: [{ topic: "A", entries: [{ question: "q" }] }],
    });

    expect(topics).toEqual([
      { topic: "A", entries: [{ question: "q", benchmark: "" }] },
    ]);
  });

  it("returns a single empty topic for invalid/empty input", () => {
    expect(normalizeToTopics(null).topics).toEqual([
      { topic: "", entries: [{ question: "", benchmark: "" }] },
    ]);
    expect(normalizeToTopics({}).topics).toEqual([
      { topic: "", entries: [{ question: "", benchmark: "" }] },
    ]);
  });
});

describe("hasContent", () => {
  it("is false when every entry is blank", () => {
    expect(
      hasContent([{ topic: "T", entries: [{ question: "", benchmark: "" }] }]),
    ).toBe(false);
  });

  it("is true when any entry has content", () => {
    expect(
      hasContent([{ topic: "", entries: [{ question: "Q", benchmark: "" }] }]),
    ).toBe(true);
  });
});

describe("canPublishTopics", () => {
  it("regular mode requires the Question (benchmark optional)", () => {
    const onlyBenchmark = [
      { topic: "T", entries: [{ question: "", benchmark: "B" }] },
    ];
    const withQuestion = [
      { topic: "T", entries: [{ question: "Q", benchmark: "" }] },
    ];
    expect(canPublishTopics(onlyBenchmark, false)).toBe(false);
    expect(canPublishTopics(withQuestion, false)).toBe(true);
  });

  it("advanced mode requires search text, AI analysis and display question", () => {
    const partial = [
      {
        topic: "T",
        entries: [
          {
            question: "",
            benchmark: "",
            searchQuery: "sq",
            aiAnalysisQuestion: "ai",
            displayQuestion: "",
          },
        ],
      },
    ];
    const complete = [
      {
        topic: "T",
        entries: [
          {
            question: "",
            benchmark: "",
            searchQuery: "sq",
            aiAnalysisQuestion: "ai",
            displayQuestion: "dq",
          },
        ],
      },
    ];
    expect(canPublishTopics(partial, true)).toBe(false);
    expect(canPublishTopics(complete, true)).toBe(true);
  });
});
