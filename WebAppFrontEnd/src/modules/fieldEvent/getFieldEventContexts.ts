import type { SourcesPanelData } from "@/components/Chat/projectChat/SourcesPanel";
import { db, DocumentVersion, eventDocumentVersion, Subchunk } from "@/db";
import { NotFoundError } from "@/utils/api-errors";
import { and, asc, desc, eq } from "drizzle-orm";

type Props = {
  orgId: string;
  projectId: string;
  eventId: string;
};

const parseStoredSources = (
  response: string,
): SourcesPanelData["usedSources"] | null => {
  try {
    const parsed = JSON.parse(response) as {
      sources?: SourcesPanelData["usedSources"];
    };
    return Array.isArray(parsed.sources) ? parsed.sources : null;
  } catch {
    return null;
  }
};

export async function getFieldEventContexts({
  orgId,
  projectId,
  eventId,
}: Props) {
  const event = await db.query.fieldEvent.findFirst({
    where: (tbl) =>
      and(
        eq(tbl.id, eventId),
        eq(tbl.orgId, orgId),
        eq(tbl.projectId, projectId),
      ),
    with: { eventAnalysisQueries: true },
  });
  if (!event) throw new NotFoundError("Field event not found");

  const sourceDocumentVersions = await db
    .select({
      id: DocumentVersion.id,
      documentId: DocumentVersion.documentId,
      path: DocumentVersion.path,
      fileId: DocumentVersion.fileId,
    })
    .from(eventDocumentVersion)
    .innerJoin(
      DocumentVersion,
      eq(eventDocumentVersion.documentVersionId, DocumentVersion.id),
    )
    .where(eq(eventDocumentVersion.eventId, eventId));

  const subchunks = await Promise.all(
    sourceDocumentVersions.map((documentVersion) =>
      db.query.Subchunk.findFirst({
        where: eq(Subchunk.fileId, documentVersion.fileId),
        orderBy: [desc(Subchunk.runId), asc(Subchunk.chunkIndex)],
      }),
    ),
  );

  const defaultUsedSources: SourcesPanelData["usedSources"] =
    sourceDocumentVersions.map((documentVersion, index) => {
      const subchunk = subchunks[index];
      return {
        documentVersion: {
          id: documentVersion.id,
          documentId: documentVersion.documentId,
          path: documentVersion.path,
        },
        subchunk: {
          content: subchunk?.content ?? "Source content unavailable.",
          headings: subchunk?.headings ?? null,
          provenance: subchunk?.provenance ?? null,
        },
      };
    });

  const defaultSelectedSources: SourcesPanelData["selectedSources"] =
    sourceDocumentVersions.map((documentVersion) => ({
      documentVersion: {
        id: documentVersion.id,
        documentId: documentVersion.documentId,
        path: documentVersion.path,
      },
    }));

  const perQuery = Object.fromEntries(
    event.eventAnalysisQueries
      .filter((q) => q.kind === "per_query")
      .map((q) => [
        q.id,
        {
          usedSources: parseStoredSources(q.response) ?? defaultUsedSources,
          selectedSources: defaultSelectedSources,
        },
      ]),
  );

  const next = event.eventAnalysisQueries.find((q) => q.kind === "next_steps");
  const nextSteps = next
    ? {
        usedSources: parseStoredSources(next.response) ?? defaultUsedSources,
      }
    : null;

  return {
    nextSteps: nextSteps
      ? {
          usedSources: nextSteps.usedSources,
          selectedSources: defaultSelectedSources,
        }
      : null,
    perQuery,
  };
}
