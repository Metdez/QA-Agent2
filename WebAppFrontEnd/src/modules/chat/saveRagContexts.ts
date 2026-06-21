import { db, messageDocumentVersion, messageSubchunk } from "@/db";
import type { RetrievedContext } from "@/modules/chat/queryRag";
import { upsertSubchunksFromContexts } from "@/modules/rag/upsertSubchunksFromContexts";

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function saveRagContexts(
  tx: DbTx,
  messageId: string,
  contexts: RetrievedContext[],
  resolvedFiles: { fileId: string; documentVersionId: string }[],
  useProjectIndex = false,
): Promise<void> {
  // Record which document versions were selected for this message.
  // Skipped for project-index queries: there is no meaningful per-file selection
  // to persist (the whole project index was searched), and the count could be huge.
  if (!useProjectIndex) {
    await tx
      .insert(messageDocumentVersion)
      .values(
        resolvedFiles.map((f) => ({
          projectMessageId: messageId,
          documentVersionId: f.documentVersionId,
        })),
      )
      .onConflictDoNothing();
  }

  if (contexts.length === 0) return;

  // Build fileId → documentVersionId lookup from the resolved files.
  // If two document versions share the same fileId (same physical file,
  // rare edge case), the last one wins — both point to the same content.
  const fileIdToDocVersionId = new Map(
    resolvedFiles.map((f) => [f.fileId, f.documentVersionId]),
  );

  await upsertSubchunksFromContexts(tx, contexts);

  // Build junction rows
  const junctionRows: (typeof messageSubchunk.$inferInsert)[] = [];

  for (const ctx of contexts) {
    const matched = ctx.matched_subchunk;
    const dvId = fileIdToDocVersionId.get(matched.file_id);
    if (!dvId)
      throw new Error(`No documentVersionId for fileId ${matched.file_id}`);
    junctionRows.push({
      projectMessageId: messageId,
      documentVersionId: dvId,
      fileId: matched.file_id,
      runId: matched.run_id,
      chunkIndex: matched.index,
      distance: ctx.distance,
      relevanceScore: ctx.relevance_score,
    });
  }

  if (junctionRows.length > 0) {
    await tx.insert(messageSubchunk).values(junctionRows).onConflictDoNothing();
  }
}
