import { Subchunk } from "@/db";
import type { RetrievedContext } from "@/modules/chat/queryRag";

type SubchunkInsertTx = {
  insert: (table: typeof Subchunk) => {
    values: (values: (typeof Subchunk.$inferInsert)[]) => {
      onConflictDoNothing: () => Promise<unknown>;
    };
  };
};

export async function upsertSubchunksFromContexts(
  tx: SubchunkInsertTx,
  contexts: RetrievedContext[],
) {
  if (contexts.length === 0) return;

  const subchunkMap = new Map<string, typeof Subchunk.$inferInsert>();

  for (const ctx of contexts) {
    for (const sub of [ctx.matched_subchunk, ...ctx.section_subchunks]) {
      const key = `${sub.file_id}:${sub.run_id}:${sub.index}`;
      subchunkMap.set(key, {
        fileId: sub.file_id,
        runId: sub.run_id,
        chunkIndex: sub.index,
        content: sub.content,
        headings: sub.headings,
        sectionIndex: sub.section_index,
        provenance: sub.provenance,
      });
    }
  }

  const inserts = [...subchunkMap.values()];
  if (inserts.length === 0) return;

  await tx.insert(Subchunk).values(inserts).onConflictDoNothing();
}
