import { db, eventAnalysisQuery, eventDocumentVersion, FieldEvent } from "@/db";
import { getProjectFilesForRag } from "@/modules/document/getProjectFilesForRag";
import { getEventAnalysis } from "@/modules/fieldEvent/getEventAnalysis";
import { patchFieldEvent } from "@/modules/fieldEvent/queries/queries";
import { upsertSubchunksFromContexts } from "@/modules/rag/upsertSubchunksFromContexts";

export { generateAndSaveAnalysis };

async function generateAndSaveAnalysis(
  context: { eventId: string; orgId: string; projectId: string },
  fieldEvent: FieldEvent,
  locale: string,
  projectName: string,
) {
  const { id: eventId, description: fieldEventDescription } = fieldEvent;
  const projectFiles = await getProjectFilesForRag(context);
  const analysis = await getEventAnalysis({
    orgId: context.orgId,
    projectFiles,
    projectName,
    eventDescription: fieldEventDescription,
    locale,
  });

  type EventAnalysisQueryInsert = typeof eventAnalysisQuery.$inferInsert;
  const allContexts = [
    ...analysis.perQueryResults.flatMap((q) => q.contexts),
    ...analysis.nextSteps.contexts,
  ];
  await upsertSubchunksFromContexts(db, allContexts);

  await db.insert(eventAnalysisQuery).values([
    ...analysis.perQueryResults.map(
      (q): EventAnalysisQueryInsert => ({
        eventId,
        kind: "per_query",
        query: q.query,
        response: JSON.stringify({ response: q.response, sources: q.sources }),
      }),
    ),
    {
      eventId,
      kind: "next_steps",
      query: analysis.nextSteps.query,
      response: JSON.stringify({
        response: analysis.nextSteps.response,
        sources: analysis.nextSteps.sources,
      }),
    },
  ]);

  await db.insert(eventDocumentVersion).values(
    projectFiles.map((f) => ({
      eventId,
      documentVersionId: f.documentVersionId,
    })),
  );

  await patchFieldEvent(context, {
    synthesis: analysis.synthesis,
    status: "OPEN",
  });
}
