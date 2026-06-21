import type { SourcesPanelData } from "@/components/Chat/projectChat/SourcesPanel";
import { getOrgNameById } from "@/db";
import { getServerBackendFetch } from "@/lib/api/backend/server";
import { handleErrors } from "@/lib/api/backend/shared";
import type { RetrievedContext } from "@/modules/chat/queryRag";
import { ProjectFileForRag } from "@/modules/document/getProjectFilesForRag";
import { synthesizeResponses } from "@/modules/fieldEvent/synthesizeResponse";
import { z } from "zod/v4";

const NEXT_STEPS_QUERY =
  "What are the next steps? Respond in the same language as the issue description.";
const ragQueryResponseSchema = z.object({
  response: z.string(),
  contexts: z.array(z.custom<RetrievedContext>()),
});

const toSources = (
  contexts: RetrievedContext[],
  projectFiles: ProjectFileForRag[],
): SourcesPanelData["usedSources"] => {
  const fileById = new Map(projectFiles.map((f) => [f.fileId, f]));
  const sources: SourcesPanelData["usedSources"] = [];

  for (const ctx of contexts) {
    const sub = ctx.matched_subchunk;
    const file = fileById.get(sub.file_id);
    if (!file) continue;
    sources.push({
      documentVersion: {
        id: file.documentVersionId,
        documentId: file.documentId,
        path: file.fileName,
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
    });
  }

  return sources;
};

export async function getEventAnalysis({
  orgId,
  projectFiles,
  projectName,
  eventDescription,
  locale,
}: {
  orgId: string;
  projectFiles: ProjectFileForRag[];
  projectName: string;
  eventDescription: string;
  locale: string;
}) {
  const orgName = await getOrgNameById(orgId);
  const client = await getServerBackendFetch();

  const { queries } = await handleErrors(
    client.POST("/fieldapps/issues/queries", {
      body: {
        description: eventDescription,
        locale,
        metrics: { org_name: orgName },
      },
    }),
  );

  const runRag = async (query: string) => {
    const ragResult = await handleErrors(
      client.POST("/rag/query", {
        body: {
          query: `${eventDescription}\n${query}`,
          files: projectFiles.map((f) => ({
            file_id: f.fileId,
            file_name: f.fileName,
          })),
          project_name: projectName,
          locale,
          metrics: { org_name: orgName },
        },
      }),
    );
    const { response, contexts } = ragQueryResponseSchema.parse(ragResult);
    return {
      query,
      response,
      contexts,
      sources: toSources(contexts, projectFiles),
    };
  };

  const [perQueryResults, nextSteps] = await Promise.all([
    Promise.all(queries.map(runRag)),
    runRag(NEXT_STEPS_QUERY),
  ]);

  const synthesis = await synthesizeResponses({
    eventDescription,
    perQueryResults,
    nextSteps: nextSteps.response,
  });

  return {
    usedDocumentVersions: projectFiles.map((f) => f.documentVersionId),
    perQueryResults,
    nextSteps,
    synthesis,
  };
}
