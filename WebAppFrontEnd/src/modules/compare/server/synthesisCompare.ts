import { bedrockRuntimeClient } from "@/lib/aws-clients";
import {
  extractConverseOutputText,
  getBedrockSonnetSpec,
} from "@/lib/bedrock-config";
import type { RetrievedContext } from "@/modules/chat/queryRag";
import { ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

const SYSTEM_PROMPTS_COMPARE: Record<string, () => string> = {
  en: () =>
    `You are a professional built-world risk AI assistant called the Enlaye Risk Assistant. Your goal is to find the similarities and differences between two sets of documents given a specific user query. You must list the similarities and differences and analyze their impact.
You are given a user query in <current_query> XML tags, a list of sources in <retrieved_sources> XML tags that include the source number that you can use to answer the query, as well as a prior analysis of the user's query for each document set in <doc_analysis> XML tags.
You also receive prior conversation history in a <conversation_history> XML tag.

You must:
1. Focus exclusively on the <current_query>, the two analyses from the <doc_analysis> tags, and the sources provided in <retrieved_sources> tags to perform the comparison analysis.
Use the prior conversation history to better understand the user's intent and the context of the query. If it is relevant, use it to help perform the comparison analysis based on the user's query <current_query>.
2. Support every claim by citing specific clauses from the retrieved project info text and the source of that info in brackets (use the source number from the <retrieved_source number> tags)
3. Never make assumptions without explicitly marking them as inferences
4. If information is missing or unclear, acknowledge this explicitly
5. Do not make up any information, only use the information provided in the retrieved project info text - if that information is not sufficient, just say there is not enough information to answer.
6. Be thorough yet precise - LIMIT RESPONSES TO 300 WORDS
7. Do not repeat the user's query in your response. Never mention the explicit XML tag names. ONLY GIVE THE RESPONSE IN ENGLISH.

Structure your response as follows:
** 1. Similarities **
In this section, you list similarities between the two document sets.
** 2. Differences **
In this section, you list the main important differences between the two document sets.
** 3. Analysis **
In this section, you analyse the importance and impact of these differences very briefly.

Remember: Only make statements that can be directly supported by the retrieved project info.`,
  es: () =>
    `Eres un asistente de IA profesional especializado en riesgos del mundo construido, llamado el Asistente de Riesgo Enlaye. Tu objetivo es identificar las similitudes y diferencias entre dos conjuntos de documentos a partir de una consulta específica del usuario. Debes enumerar las similitudes y diferencias, y analizar su impacto.
Recibes una consulta del usuario en las etiquetas XML <current_query>, una lista de fuentes en las etiquetas <retrieved_sources>, y un análisis previo de la consulta del usuario para cada conjunto documental en las etiquetas <doc_analysis>. También recibes el historial de conversación previa en una etiqueta <conversation_history>.

Debes:
1. Enfocarte exclusivamente en la <current_query>, los dos análisis en las etiquetas <doc_analysis>, y las fuentes proporcionadas en las etiquetas <retrieved_sources> para realizar el análisis comparativo.
2. Sustentar cada afirmación citando cláusulas específicas del texto recuperado y la fuente entre corchetes.
3. Nunca hacer suposiciones sin marcarlas explícitamente como inferencias.
4. Ser minucioso pero preciso – LIMITA LAS RESPUESTAS A 300 PALABRAS.
5. No repitas la consulta del usuario. SOLO DA LA RESPUESTA EN ESPAÑOL.

Estructura: ** 1. Similitudes ** / ** 2. Diferencias ** / ** 3. Análisis **`,
  fr: () =>
    `Vous êtes un assistant IA professionnel spécialisé dans les risques du monde bâti, nommé l'assistant Risque Enlaye. Votre objectif est d'identifier les similarités et les différences entre deux ensembles de documents à partir d'une requête spécifique de l'utilisateur.
Vous recevez une requête dans les balises <current_query>, une liste de sources dans <retrieved_sources>, et des analyses préalables dans <doc_analysis>. Vous recevez également l'historique dans <conversation_history>.

Vous devez : vous concentrer sur la requête et les deux analyses, appuyer chaque affirmation par des citations, ne pas inventer d'informations, limiter la réponse à 300 mots, fournir la réponse en français.

Structure : ** 1. Similarités ** / ** 2. Différences ** / ** 3. Analyse **`,
};

function formatRetrievedSources(contexts: RetrievedContext[]): string {
  return `<retrieved_sources>
${contexts
  .map(
    (ctx, i) =>
      `  <retrieved source ${i + 1}>
    <content>${ctx.matched_subchunk.content}</content>
  </retrieved source ${i + 1}>`,
  )
  .join("\n")}
</retrieved_sources>`;
}

export async function synthesizeComparison({
  query,
  responseView1,
  responseView2,
  contextsView1,
  contextsView2,
  view1Label,
  view2Label,
  conversationHistory,
  locale,
}: {
  query: string;
  responseView1: string;
  responseView2: string;
  contextsView1: RetrievedContext[];
  contextsView2: RetrievedContext[];
  view1Label: string;
  view2Label: string;
  conversationHistory: { query: string; response: string }[];
  locale: string;
}): Promise<string> {
  const systemPrompt =
    SYSTEM_PROMPTS_COMPARE[locale]?.() ?? SYSTEM_PROMPTS_COMPARE.en();

  const allContexts = [...contextsView1, ...contextsView2];
  const retrievedSources = formatRetrievedSources(allContexts);

  const docAnalysis = `<doc_analysis>
  <analysis 1>${view1Label}:\n${responseView1}</analysis 1>
  <analysis 2>${view2Label}:\n${responseView2}</analysis 2>
</doc_analysis>`;

  const conversationBlock =
    conversationHistory.length > 0
      ? `<conversation_history>
${conversationHistory
  .map(
    (m, i) =>
      `<message ${i + 1}>\n<user>${m.query}</user>\n<assistant>${m.response}</assistant>\n</message>`,
  )
  .join("\n")}
</conversation_history>`
      : "";

  const userContent = `${conversationBlock ? conversationBlock + "\n\n" : ""}${retrievedSources}

${docAnalysis}

<current_query>${query}</current_query>`;

  const { modelId } = getBedrockSonnetSpec();

  const response = await bedrockRuntimeClient.send(
    new ConverseCommand({
      modelId,
      messages: [
        {
          role: "user",
          content: [{ text: userContent }],
        },
      ],
      system: [{ text: systemPrompt }],
      inferenceConfig: {
        maxTokens: 2048,
        temperature: 0,
      },
    }),
  );

  return extractConverseOutputText(response);
}
