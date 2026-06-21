import { sql, type AnyColumn, type SQL } from "drizzle-orm";

export { escapeLikePattern, textSearch, textSearchCondition, textSimilarity };

const SIMILARITY_THRESHOLD = 0.3;

const escapeLikePattern = (value: string): string =>
  value.replace(/[\\%_]/g, (char) => `\\${char}`);

const textSimilarity = (column: AnyColumn, query: string): SQL<number> =>
  sql<number>`word_similarity(${query}, ${column})`;

/** Substring match (ILIKE) or trigram word similarity for typo tolerance. */
const textSearchCondition = (column: AnyColumn, query: string): SQL<boolean> =>
  sql<boolean>`(${column} ILIKE ${`%${escapeLikePattern(query)}%`} OR ${textSimilarity(column, query)} > ${SIMILARITY_THRESHOLD})`;

/** Filter + rank expressions for a single text search query. */
const textSearch = (column: AnyColumn, query: string) => ({
  condition: textSearchCondition(column, query),
  similarity: textSimilarity(column, query),
});
