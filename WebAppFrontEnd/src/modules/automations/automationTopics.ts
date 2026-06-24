/**
 * Adapters between the topic-grouped builder model and the flat row model that
 * the automation backend (job manifest + `enlaye-automations/pipeline.py`) expects.
 *
 * Automations are stored as a nested `{ topics }` document in S3.
 */

export const AUTOMATION_DESCRIPTION_MIN_LENGTH = 50;

export type TopicEntry = {
  /** Basic-mode "Question" column. */
  question: string;
  /** Maps 1:1 to the backend `companyPosition`. */
  benchmark: string;
  searchQuery?: string;
  aiAnalysisQuestion?: string;
  displayQuestion?: string;
};

export type AutomationTopic = {
  topic: string;
  entries: TopicEntry[];
};

export type AutomationTopicsDocument = {
  topics: AutomationTopic[];
};

/** The flat shape consumed by the job manifest and the Python pipeline. */
export type FlatAutomationRow = Record<string, string>;

export const emptyEntry = (): TopicEntry => ({ question: "", benchmark: "" });

export const emptyTopic = (): AutomationTopic => ({
  topic: "",
  entries: [emptyEntry()],
});

const ADVANCED_FIELDS = [
  "searchQuery",
  "aiAnalysisQuestion",
  "displayQuestion",
] as const;

export const entryIsAdvanced = (entry: TopicEntry): boolean =>
  ADVANCED_FIELDS.some((field) => entry[field] !== undefined);

export const anyEntryIsAdvanced = (topics: AutomationTopic[]): boolean =>
  topics.some((topic) => topic.entries.some(entryIsAdvanced));

const entryIsEmpty = (entry: TopicEntry): boolean =>
  !entry.question.trim() &&
  !entry.benchmark.trim() &&
  !(entry.searchQuery ?? "").trim() &&
  !(entry.aiAnalysisQuestion ?? "").trim() &&
  !(entry.displayQuestion ?? "").trim();

export const hasContent = (topics: AutomationTopic[]): boolean =>
  topics.some((topic) => topic.entries.some((entry) => !entryIsEmpty(entry)));

/**
 * Whether a row has its mandatory fields filled for the given mode.
 * Regular mode: the Question. Advanced mode: Search Text + AI Analysis +
 * Display Question. The Benchmark is optional in both modes.
 */
export const isEntryComplete = (
  entry: TopicEntry,
  isAdvanced: boolean,
): boolean =>
  isAdvanced
    ? Boolean(
        entry.searchQuery?.trim() &&
          entry.aiAnalysisQuestion?.trim() &&
          entry.displayQuestion?.trim(),
      )
    : Boolean(entry.question.trim());

export const canPublishTopics = (
  topics: AutomationTopic[],
  isAdvanced: boolean,
): boolean =>
  topics.some((topic) =>
    topic.entries.some((entry) => isEntryComplete(entry, isAdvanced)),
  );

export const canPublishAutomation = ({
  title,
  description,
  topics,
  isAdvanced,
}: {
  title: string;
  description: string;
  topics: AutomationTopic[];
  isAdvanced: boolean;
}): boolean =>
  Boolean(title.trim()) &&
  description.trim().length >= AUTOMATION_DESCRIPTION_MIN_LENGTH &&
  canPublishTopics(topics, isAdvanced);

/**
 * Flatten the nested topics into the legacy flat-row shape. Empty entries are
 * dropped so they never reach the backend. The keys match exactly what
 * `pipeline.py` reads for both basic and advanced modes.
 */
export const flattenTopicsToRows = (
  topics: AutomationTopic[],
  isAdvanced: boolean,
): FlatAutomationRow[] =>
  topics.flatMap((topic) =>
    topic.entries
      .filter((entry) => !entryIsEmpty(entry))
      .map(
        (entry): FlatAutomationRow =>
          isAdvanced
            ? {
                riskTopic: topic.topic,
                searchQuery: entry.searchQuery ?? "",
                aiAnalysisQuestion: entry.aiAnalysisQuestion ?? "",
                displayQuestion: entry.displayQuestion ?? "",
                companyPosition: entry.benchmark,
              }
            : {
                riskTopic: topic.topic,
                analysisQuestions: entry.question,
                companyPosition: entry.benchmark,
              },
      ),
  );

const asString = (value: unknown): string =>
  typeof value === "string" ? value : "";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const coerceEntry = (value: unknown): TopicEntry => {
  if (!isRecord(value)) return emptyEntry();

  const entry: TopicEntry = {
    question: asString(value.question),
    benchmark: asString(value.benchmark),
  };

  for (const field of ADVANCED_FIELDS) {
    if (value[field] !== undefined) entry[field] = asString(value[field]);
  }

  return entry;
};

const coerceTopic = (value: unknown): AutomationTopic => {
  if (!isRecord(value)) return emptyTopic();

  const entries = Array.isArray(value.entries)
    ? value.entries.map(coerceEntry)
    : [];

  return {
    topic: asString(value.topic),
    entries: entries.length > 0 ? entries : [emptyEntry()],
  };
};

/** Group legacy flat rows into topics, preserving first-seen topic order. Used by migration script only. */
export const groupRowsToTopics = (rows: unknown[]): AutomationTopic[] => {
  const byTopic = new Map<string, AutomationTopic>();

  for (const row of rows) {
    if (!isRecord(row)) continue;

    const topicName = asString(row.riskTopic);
    let topic = byTopic.get(topicName);
    if (!topic) {
      topic = { topic: topicName, entries: [] };
      byTopic.set(topicName, topic);
    }

    const entry: TopicEntry = {
      question:
        asString(row.analysisQuestions) || asString(row.displayQuestion),
      benchmark: asString(row.companyPosition),
    };
    for (const field of ADVANCED_FIELDS) {
      if (row[field] !== undefined) entry[field] = asString(row[field]);
    }

    topic.entries.push(entry);
  }

  return [...byTopic.values()];
};

/** Parse a `{ topics }` S3 document. Always returns at least one topic with one entry. */
export const normalizeToTopics = (doc: unknown): AutomationTopicsDocument => {
  const topics =
    isRecord(doc) && Array.isArray(doc.topics)
      ? doc.topics.map(coerceTopic)
      : [];

  return { topics: topics.length > 0 ? topics : [emptyTopic()] };
};
