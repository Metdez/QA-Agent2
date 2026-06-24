import type { SourcesPanelData } from "@/components/Chat/projectChat/SourcesPanel";
import { getProjectById } from "@/db";
import { streamPromisesResults } from "@/lib/streamPromisesResults";
import { type Message, queryRag } from "@/modules/chat/queryRag";
import { NotFoundError } from "@/utils/api-errors";
import { buildSourcesPanelData } from "./buildSourcesPanelData";
import { synthesizeComparison } from "./synthesisCompare";

export type CompareStreamEvent =
  | {
      type: "project1";
      response: string;
      sourcesPanelData: SourcesPanelData;
    }
  | {
      type: "project2";
      response: string;
      sourcesPanelData: SourcesPanelData;
    }
  | { type: "synthesis_start" }
  | {
      type: "synthesis";
      response: string;
    };

export async function* runCompareWorkflow({
  orgId,
  projectId,
  documentVersionIdsView1,
  documentVersionIdsView2,
  query,
  conversationHistory = [],
  locale,
}: {
  orgId: string;
  projectId: string;
  documentVersionIdsView1: string[];
  documentVersionIdsView2: string[];
  query: string;
  conversationHistory?: Message[];
  locale: string;
}): AsyncGenerator<CompareStreamEvent, void, undefined> {
  const project = await getProjectById(orgId, projectId);
  if (!project) throw new NotFoundError("Project not found");
  const projectName = project.name;

  const promises = {
    project1: queryRag({
      agenticChat: false,
      query,
      documentVersionIds: documentVersionIdsView1,
      useProjectIndex: false,
      orgId,
      projectId,
      conversationHistory,
      projectName,
      locale,
    }),
    project2: queryRag({
      agenticChat: false,
      query,
      documentVersionIds: documentVersionIdsView2,
      useProjectIndex: false,
      orgId,
      projectId,
      conversationHistory,
      projectName,
      locale,
    }),
  };

  const results = streamPromisesResults(promises);

  for await (const { key, result } of results) {
    yield {
      type: key,
      response: result.response,
      sourcesPanelData: buildSourcesPanelData(
        result.contexts,
        result.resolvedFiles,
      ),
    };
  }

  const rag1 = await promises.project1;
  const rag2 = await promises.project2;

  yield { type: "synthesis_start" };

  const historyPairs: { query: string; response: string }[] = [];
  for (let i = 0; i < conversationHistory.length - 1; i += 2) {
    const userMsg = conversationHistory[i];
    const assistantMsg = conversationHistory[i + 1];
    if (userMsg?.role === "user" && assistantMsg?.role === "assistant") {
      historyPairs.push({
        query: userMsg.content,
        response: assistantMsg.content,
      });
    }
  }

  const synthesis = await synthesizeComparison({
    query,
    responseView1: rag1.response,
    responseView2: rag2.response,
    contextsView1: rag1.contexts,
    contextsView2: rag2.contexts,
    view1Label: projectName,
    view2Label: `${projectName} (Version 2)`,
    conversationHistory: historyPairs,
    locale,
  });

  yield { type: "synthesis", response: synthesis };
}
