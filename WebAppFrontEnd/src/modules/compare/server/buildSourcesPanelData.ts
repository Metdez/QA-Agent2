import type { SourcesPanelData } from "@/components/Chat/projectChat/SourcesPanel";
import type { ResolvedFile, RetrievedContext } from "@/modules/chat/queryRag";

/**
 * Builds SourcesPanelData from RAG result (contexts + resolved files).
 * Used by the compare workflow only; regular chat loads panel data from DB via getMessageContexts.
 */
export function buildSourcesPanelData(
  contexts: RetrievedContext[],
  resolvedFiles: ResolvedFile[],
): SourcesPanelData {
  const fileIdToResolved = new Map(resolvedFiles.map((f) => [f.fileId, f]));

  const usedSources = contexts.map((ctx) => {
    const sub = ctx.matched_subchunk;
    const resolved = fileIdToResolved.get(sub.file_id);
    if (!resolved)
      throw new Error(`No resolved file for file_id ${sub.file_id}`);
    return {
      documentVersion: {
        id: resolved.documentVersionId,
        documentId: resolved.documentId,
        path: resolved.fileName,
      },
      subchunk: {
        content: sub.content,
        headings: sub.headings ?? null,
        provenance: sub.provenance?.length
          ? sub.provenance.map((p) => ({
              page: p.page,
              bounding_box: p.bounding_box ?? null,
            }))
          : null,
      },
    };
  });

  const selectedSources = resolvedFiles.map((f) => ({
    documentVersion: {
      id: f.documentVersionId,
      documentId: f.documentId,
      path: f.fileName,
    },
  }));

  return { usedSources, selectedSources };
}
