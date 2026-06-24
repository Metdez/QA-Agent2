# Enlaye Agentic Chat — MVP V1.0

**Product Area:** Risk Analysis Platform

**Document Type:** Product Requirements Document

**Status:** Draft

**Version:** 1.0

**Author:** Stamati

**Last Updated:** March 18, 2026

---

## 1. Overview

Enlaye already has a working chat with hybrid RAG (BM25 + vector search [soon!]). This MVP layers a 5-node LangGraph orchestration framework on top of that existing infrastructure to transform the chat from a single-shot retrieval tool into a true project analysis agent. The orchestration adds intent routing, parallel query decomposition, per-sub-query responses, and a merged synthesize + reflect node — all wrapped in session memory that supports genuine multi-turn conversation.

The core philosophy: **the AI knows what it found; the user knows if that is enough.**

![enlaye_agentic_chat_final.svg](Enlaye%20Agentic%20Chat%20%E2%80%94%20MVP%20V1%200/enlaye_agentic_chat_final.svg)

---

## 2. Problem Statement

Enlaye's existing RAG pipeline is single-shot: retrieve, rerank, generate. This works for simple lookups but breaks down for complex, multi-faceted risk queries (e.g. "find all liability clauses across subcontracts touching this scope"). Autonomous agentic loops that attempt to self-correct are expensive, slow, and prone to hallucinated confidence. Construction professionals have domain expertise the AI does not — they are better positioned to judge whether a result is complete enough to act on.

---

## 3. Goals

- Enable users to complete a risk query end-to-end through a simple chat interface
- Avoid unnecessary RAG calls for queries that do not require document retrieval
- Surface not just answers but gaps and follow-up options so users can guide the next step
- Build a robust turn-by-turn conversational layer with session memory, extensible to cross-session memory in v2 and further complexity like summarization, long-term memory systems, searching certain file types and searching through metadata or summary database info to answer questions like “what’s this document about”
- Ship in one week of engineering work, leveraging the existing hybrid RAG stack
- Allow users to interact with the chat even without files selected — Node 1 routes appropriately and guides the user when document retrieval is needed but no files are in scope

---

## 4. Non-Goals (MVP)

| Item                                                                                     | Notes                                                                                                      |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Cross-session memory                                                                     | Session memory schema is designed for extension; implementation deferred to v2                             |
| Cross-project search                                                                     | Handled by a separate metadata routing layer; out of scope here                                            |
| Autonomous multi-hop looping                                                             | Human is always in the loop after each RAG iteration                                                       |
| Model cost optimization                                                                  | Sonnet 4.6 everywhere for now; Haiku candidates identified for v2                                          |
| Construction domain knowledge graph                                                      | Deferred; let observed failure modes justify the investment                                                |
| Long-term memory summarization with project and user json memories                       | Deferred to v2 alongside cross-session memory                                                              |
| Metadata and summaries as searchable content extracted during the Conversion process     | Deferred to V3 when the Converter has built all this info and potentially linked info into knowledge graph |
| Route to proper model (ex analyzing a drawing may work better with model A over model B) | Deferred to V2                                                                                             |

---

## 5. Users

| User Type           | Primary Use                                                   |
| ------------------- | ------------------------------------------------------------- |
| Project Managers    | Querying specs, RFIs, change orders for active risk signals   |
| Bid Directors       | Pre-construction risk analysis across contract and scope docs |
| Public Agency Staff | Reviewing contract and compliance documents for risk exposure |

All users are Enlaye customers with uploaded project documents accessible in the system. The chat is scoped to a single project per session for now.

---

## 6. Orchestration Architecture

### 6.1 Core Design Principle

Every user message — whether a new query, a follow-up, a pivot, a reformat request, or a clarification — re-enters the graph at Node 1. There is no special gate or branching at the chat interface level. Node 1 decides what to do with every message, including detecting when a query is too complex for parallel RAG and guiding the user to simplify.

### 6.2 Graph Overview

```
User message (any turn)
        ↓
Node 1 · Intent routing & complexity triage
        ↓                         ↓
   no RAG / too complex       RAG needed (clean retrieval intent)
        ↓                         ↓
Direct chat response         Node 2 · Query purifier
(guides user if needed)           ↓
        ↓               Node 3 · Parallel per-sub-query  ← map
        ↓                 3a: Retrieval (BM25 + vector + rerank)
        ↓                 3b: Mini-synthesis per sub-query (LLM)
        ↓                         ↓  ↓  ↓  (parallel)
        ↓               Node 4 · Synthesize + reflect  ← reduce
        ↓                         ↓
        └────────────→  Response surfaced to user
                                  ↓
                         User replies (chat interface)
                                  ↓
                         re-enters at Node 1
```

---

## 7. Session Memory

Defined first because every node reads from and writes to session state.

### 7.1 Schema

```python
from typing import Annotated
import operator

class TurnMemory(TypedDict):
    role:    str          # "user" | "assistant"
    content: str          # message text; assistant turns capped at ≤400 tokens
    sources: list[dict]   # [{file_name, path, page_nums, section_title}]
                          # empty list for user turns

class SessionState(TypedDict):
    turns:        list[TurnMemory]  # alternating user/assistant; max 20 entries (10 turns)
    active_files: list[str]         # file IDs; persists until user explicitly changes selection
    sub_answers:  Annotated[list[dict], operator.add]  # ← this line may be necessary to ensure that the parallel RAG sub-queries don't overwrite each other in State for LangGraph... We need node 4 to receive a list of RAG responses, not just the last one to get written in memory :)

```

### 7.2 Design Rationale

The schema is intentionally minimal. It mirrors a standard chat history — the format every LLM already understands natively. Gaps, suggestions, format intent, and confidence signals are all part of the assistant's natural language answer and do not need to be separately extracted into structured fields. Future nodes can read prior turn content directly; the model can infer what was previously suggested from the answer text itself.

Sources are the only metadata pulled out explicitly, because file name, path, page numbers, and section title cannot be reliably reconstructed from answer text alone — and they are needed both for UI citation rendering and for the reflection logic in Node 4. This metadata will later include file type tags and potentially a summary of what the doc is about; this requires getting more out of the converter step.

### 7.3 Bedrock API Reconstruction

At each node call, the LangGraph state turns are trivially reconstructed into the Bedrock Converse API messages format:

```python
def to_bedrock_messages(turns: list[TurnMemory]) -> list[dict]:
    return [
        {"role": t["role"], "content": [{"text": t["content"]+"\nSources:"+format(t["sources"])}
        for t in turns
    ]
```

Source metadata is appended to assistant turns in Bedrock history so nodes can reason about prior retrieval coverage. Full chunk content is never passed. This information can be useful in particular for Node 4 as well as Nodes 1 and maybe 2.

### 7.4 Memory Budget

| Field              | Estimated tokens per turn |
| ------------------ | ------------------------- |
| User query         | ~30                       |
| Assistant answer   | ≤400                      |
| Sources metadata   | ~80                       |
| **Total per turn** | **~510 tokens**           |

10 turns × ~510 tokens = **~5,100 tokens** for full session memory. Negligible relative to Sonnet 4.6's 200k context window. The 10-turn cap is a soft guardrail; oldest turn pair is dropped at turn 11.

This can be tested and we can even add in Node 1 a simple request to the user to start a new chat when they get close to their max context window or just too much context is created and a new chat would just help.

### 7.5 File Selection

`active_files` persists at the session level - we already handle this with the box ticks in the file selector. The user must explicitly update their file selection; it does not reset between turns. Each assistant turn's `sources` records which files were actually cited, giving future turns and Node 4's reflection logic accurate sourcing history.

### 7.6 Memory Write-Back

Session memory is written after each response is surfaced — on both RAG and no-RAG turns. For no-RAG turns, `sources` is an empty list.

---

## 8. Node Specifications

---

### Node 1 — Intent Routing & Complexity Triage

**Purpose:** Classify every incoming user message. Decide whether the message requires document retrieval, can be answered from LLM knowledge and session history, or is too complex or multi-step for parallel RAG and should be redirected with guidance. This node is the sole gatekeeper — it absorbs all edge case handling so that downstream nodes can be simple and focused.

**Model:** Claude Sonnet 4.6 *(v2 candidate: Haiku 3.5 or Llama 3.3 70B)*

**Inputs:**

- Current user message
- Session memory (full turns list + active files)

**Output schema:**

```python
{
  "route":            str,   # "rag" | "direct"
  "suggest_new_chat": bool,  # true if topic has significantly shifted
  "direct_reason":    str    # if route == "direct": "conversational" | "too_complex" | "topic_change"
                             # used to shape the direct chat response tone
}
```

**Routing logic:**

| Condition                       | Route                               | Notes                              |
| ------------------------------- | ----------------------------------- | ---------------------------------- |
| Clean retrieval intent          | `rag`                               | Query is answerable from documents |
| Conversational / definitional   | `direct`                            | No documents needed                |
| Answerable from session history | `direct`                            | Prior turns have the answer        |
| Multi-step / planning request   | `direct`                            | Guide user to break it down        |
| Ambiguous / too broad           | `direct`                            | Ask clarifying question            |
| Major topic shift               | `direct` + `suggest_new_chat: true` | Nudge to start fresh               |

**Prompt goal:** Classify the user's intent accurately using session context. Crucially, detect when a message is structurally unsuitable for parallel RAG — not because it's hard, but because it has multiple sequential dependencies or requires planning before retrieval makes sense.

**Example prompt framing:**

```
You are the intent router for a construction risk analysis assistant.

Given the conversation history and the latest user message, classify the message
into one of two routes:

- "rag": the message has a clear retrieval intent that can be decomposed into
  1-5 parallel document search queries. The message may contain format
  instructions (e.g. "give me a table") but at its core it is asking for
  specific information from uploaded project documents.

- "direct": the message should be answered directly without document retrieval.
  This includes:
    - Conversational or clarification messages
    - Questions answerable from the conversation history
    - Multi-step instructions or planning requests that need to be broken into
      smaller steps first (e.g. "first understand the project scope, then find
      all delay clauses, then compare them" — tell the user to start with the
      first step)
    - Requests that are too broad or ambiguous to retrieve against usefully

Also detect if the topic has significantly shifted from the conversation history.
If so, set suggest_new_chat to true and route to "direct".

Respond only with a JSON object matching this schema: {...}

Conversation history: {turns}
Latest user message: {message}
Active files: {active_files}
```

**Key design note:** When routing to `direct` due to complexity, the direct chat response should not just say "I can't do that" — it should actively guide the user. For example: *"That's a multi-step analysis. Let's start with the first part — what documents cover the milestone schedule? Once we find that, we can move to the delay clauses."* Node 1's `direct_reason`field signals to the direct chat handler what tone and guidance to apply.

---

### Node 2 — Query Purifier

**Purpose:** Take a validated retrieval-intent message (Node 1 has already confirmed it belongs in the RAG path) and produce 1–5 clean retrieval sub-queries. Strip all format instructions, output structure requests, and non-retrievable context. The output of this node goes directly into parallel vector and keyword search — it must contain only information-seeking language. It can use knowledge to understand what related questions to formulate.

**Model:** Claude Sonnet 4.6 *(v2 candidate: Haiku 3.5 or Llama 3.3 70B)*

**Inputs:**

- Current user message
- Session memory (prior gaps used to rewrite sub-queries on subsequent turns)

**Output schema:**

```python
{
  "sub_queries": list[str]   # 1–5 focused retrieval queries, format-noise-free
}
```

**Prompt goal:** Understand what facts the user is trying to retrieve from documents, decompose that intent into parallel search queries, and strip everything that isn't a document search question. Prior session gaps should inform the sub-queries on iteration — if turn 1 found nothing on mechanical specs, turn 2's sub-queries should try different angles.

**Example prompt framing:**

```
You are a query decomposition engine for a construction document search system.

Your job is to take the user's message and produce 1-5 focused retrieval queries
that can be run in parallel against a vector and keyword search index.

Rules:
- Strip all format instructions ("give me a table", "bullet points", "summarize")
- Strip all output structure requests ("first do X, then Y")
- Strip all non-retrievable context ("based on what we discussed")
- Each sub-query must be a standalone, self-contained information-seeking question
- Write sub-queries that would work well as both keyword search and semantic search
- Use prior gaps from conversation history to try different angles if a previous
  search on this topic found little

Good example:
User message: "Give me a table showing how liquidated damages are calculated
for each milestone delay, and make sure to include the cure period"

Sub-queries:
  1. "liquidated damages calculation methodology milestones"
  2. "liquidated damages rates per day delay"
  3. "cure period notice requirements before liquidated damages apply"

Bad example (do NOT do this):
  1. "give me a table of liquidated damages"  ← format noise
  2. "liquidated damages and cure period"     ← too broad, combined

Conversation history (for gap awareness): {turns}
User message: {message}
```

**Key design note:** The format instructions stripped here are not lost — they live in the original user message, which Node 4 receives directly. Node 2 never needs to pass format intent forward explicitly; Node 4 reads the original question and applies the format itself. Node 2's only job is producing clean, search-optimized queries.

---

### Node 3 — Parallel RAG (Map)

**Purpose:** For each sub-query, run hybrid retrieval followed by a focused LLM response using the retrieved chunks. Each parallel call returns a compact cited answer — not raw chunks. This keeps the context at Node 4 small regardless of retrieval volume, and scales cleanly as the document corpus grows.

**Parallelization:** All sub-query calls run concurrently via LangGraph's `Send` API.

**No session history passed here.** Retrieval must stay clean. Sub-query text already encodes everything needed for search.

### 3a — Retrieval (No LLM)

**Inputs:** Sub-query text, `active_files` (scoped to currently selected files only)

**Stack (existing Enlaye infrastructure) - Requires SL putting together Hybrid Search:**

- Hybrid search: BM25 (pg_bm25 / ParadeDB) + semantic (pgvector on Neon)
- Merge strategy: Reciprocal Rank Fusion (RRF) across BM25 and vector ranked lists
- Chunking: small chunks (Docling sections) for embedding precision; parent sections retrieved for LLM context
- Reranking: Cohere Rerank v3.5, top 50 chunks across all selected files, narrowed to section level

**Output:** Top-ranked sections with source metadata per chunk

### 3b — Responses (LLM)

**Purpose:** Answer the sub-query grounded in the retrieved sections. This is where the primary analytical work happens — the model reads potentially large retrieved context and produces a precise, cited answer for that specific sub-query. Quality here directly determines the quality of Node 4's synthesis.

**Model:** Claude Sonnet 4.6 *(stays Sonnet permanently — reads large context, core analytical work)*

**Inputs:** Sub-query text, retrieved sections from 3a

**Output per sub-query = what we already do (simple example below):**

```python
{
  "sub_answer": str,           # focused answer to this sub-query, citing sources inline
  "sources":    list[dict]     # [{file_name, path, page_nums, section_title}]
}
```

**Prompt goal:** Answer one specific retrieval question as precisely as possible using only the provided sections. Cite sources inline. Flag explicitly if the retrieved context does not contain enough information to answer the question — this is essential for Node 4's gap analysis.

**Example prompt framing or use current prompt:**

```
You are a construction document analyst answering a specific research question
using retrieved document sections.

Answer the question below using only the provided document sections.
Be precise and cite your sources inline (file name + section title).

If the retrieved sections do not contain enough information to answer the
question, say so explicitly: "The retrieved sections do not address [topic].
This may not be covered in the selected documents."

Do not speculate beyond what the documents say.
Do not reference information from outside the provided sections.

Question: {sub_query}

Retrieved sections:
{retrieved_sections}
```

**UI behavior:** Each sub-query answer is displayed as a collapsible trace in the chat UI (e.g. "▸ Sub-query 1: liquidated damages calculation methodology"). Not written to session memory — it is a UI transparency feature only.

---

### Node 4 — Synthesize + Reflect

**Purpose:** In a single LLM call, synthesize the sub-answers into a final response and reflect on what was found, what is missing, and what the user should explore next. Merging synthesis and reflection is intentional: the model naturally knows what it found and did not find as a byproduct of synthesis, making reflection a continuation of the same reasoning rather than a separate step. This saves one Sonnet call per turn and reduces the failure surface.

**Model:** Claude Sonnet 4.6 *(stays Sonnet permanently — history-aware reasoning, format application, gap analysis, and follow-up suggestion generation are all quality-critical)*

**Inputs:**

- All sub-answers + merged sources from Node 3 (no actual chunk text - just the metadata of file title and pages, etc.)
- Original user message (not the sub-queries — Node 4 reads format intent directly from here)
- Full session memory (for answer continuity across turns and to avoid repeating prior suggestions)

**Output schema:**

```python
{
  "answer":            str,          # final synthesized response, ≤400 tokens
                                     # format intent from original question applied here
  "sources_cited":     list[dict],   # merged [{file_name, path, page_nums, section_title}]
  "confidence_signal": str,          # e.g. "3 strong matches, 1 partial, 1 no result"
}
```

The gaps, suggestions, and format notes are written directly into `answer` as natural language — they do not need separate structured fields. The model surfaces them as part of the response, where the user reads them naturally, and where future turns can reference them from the conversation history.

**Prompt goal:** Synthesize parallel sub-answers into one coherent, well-formatted response that directly addresses the user's original question — including any format they requested (table, bullet list, clause-by-clause breakdown). Then, in the same response, reflect honestly: what was found, what was not found, and what the user should look at next. Use session history for continuity. Never repeat a suggestion already made in a prior turn.

**Example prompt framing:**

```
You are a construction risk analysis assistant synthesizing research results
for a project professional.

You have received answers to several parallel research questions run against
the user's uploaded project documents. Your job is to:

1. SYNTHESIZE: Combine the sub-answers into a single, coherent response that
   directly addresses the user's original question. Apply any format the user
   requested (tables, bullet points, clause breakdowns, etc.) — read the
   original question carefully for format intent.

2. REFLECT: After your answer, honestly surface:
   - What was found (cite sources: file name, section, page)
   - What was NOT found or only partially found — flag gaps explicitly
   - A confidence signal (e.g. "3 strong matches, 1 partial, 1 not found")
   - 2-3 specific follow-up queries or document types the user should explore next

   Do not repeat follow-up suggestions already made in the conversation history.
   Do not speculate beyond what the sub-answers contain.
   If a sub-answer explicitly stated it found nothing, surface that as a gap.

3. FORMAT: Keep your total response to 400 tokens or fewer.

Original user question: {original_message}

Sub-answers from parallel research:
{sub_answers}

Conversation history (for continuity and to avoid repeating suggestions):
{turns}
```

**Key design note:** The reflection prompt is the core IP of this system. The majority of prompt engineering effort should be invested here. Domain-specific awareness — knowing that a missing fire rating is a meaningful gap, that a scope conflict should trigger a subcontract cross-reference, that LD clauses without a cure period are a red flag — is where Enlaye's construction expertise compounds into the product. This prompt will be iterated on continuously beyond MVP.

---

### No-RAG Path — Direct Chat Response

When Node 1 routes to `direct`, the system responds using the LLM and full session memory. No decomposition, no retrieval, no reflection.

**Model:** Claude Sonnet 4.6

**Behavior varies by `direct_reason`:**

| Reason           | Response behavior                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| `conversational` | Standard helpful reply using session context                                                                    |
| `too_complex`    | Acknowledge the request, guide user to first step: *"Let's start with X — once we find that, we can move to Y"* |
| `topic_change`   | Answer the new question + surface new chat nudge in UI                                                          |

**Prompt goal:** Be a helpful conversational partner. When the reason is `too_complex`, act as a research planner — break the user's multi-step request into a logical sequence and invite them to start with the first retrievable question.

**Example prompt framing (too_complex case):**

```
You are a construction risk analysis assistant. The user has asked something
that requires multiple sequential steps before document retrieval will be useful.

Do not attempt to retrieve documents or answer all parts at once.
Instead: acknowledge what they're trying to do, explain briefly why breaking
it into steps will give better results, and suggest the first concrete step
they should take as a follow-up question.

Be conversational and helpful — this is a collaborative research session,
not a rejection.

Conversation history: {turns}
User message: {message}
Direct reason: too_complex
```

---

## 9. Response Surface

Every RAG turn surfaces the following in the chat interface:

```
[Answer]
<synthesized response, format applied, ≤400 tokens, sources cited inline>

[What I found vs. didn't find]
<confidence signal + gaps, written naturally in the answer>

[Suggested next steps]
• <follow-up query or doc type>
• <follow-up query or doc type>

[Sources]
<cited sources rendered from sources_cited: file name, section, page>

[Sub-query trace]  ← collapsible, UI only, not in memory
  ▸ Sub-query 1: "liquidated damages calculation methodology milestones"
    <mini-synthesis answer + sources>
  ▸ Sub-query 2: "liquidated damages rates per day delay"
    <mini-synthesis answer + sources>
```

Direct chat responses surface only the answer. No gap analysis, no trace.

---

## 10. LangGraph Implementation Notes

### Graph definition

```python
from langgraph.graph import StateGraph
from langgraph.constants import Send

graph = StateGraph(SessionState)

graph.add_node("intent_routing",       node_1_intent_routing)
graph.add_node("direct_chat",          node_direct_chat)
graph.add_node("query_purifier",       node_2_query_purifier)
graph.add_node("rag_mini_synthesis",   node_3b_mini_synthesis)  # called via Send
graph.add_node("synthesize_reflect",   node_4_synthesize_reflect)

graph.set_entry_point("intent_routing")
graph.add_conditional_edges("intent_routing", route_after_intent)
graph.add_edge("query_purifier", "rag_mini_synthesis")
graph.add_edge("rag_mini_synthesis", "synthesize_reflect")
```

### Parallel sub-queries via Send API

```python
def node_2_query_purifier(state: SessionState):
    sub_queries = ...  # output from Node 2 LLM call
    return [Send("rag_mini_synthesis", {"sub_query": q}) for q in sub_queries]
```

### Human-in-the-loop

The chat interface is the human-in-the-loop mechanism. There is no `interrupt()` breakpoint — the graph completes fully each turn and the next user message starts a new graph invocation with updated session state. This is simpler to build and reason about than a mid-graph interrupt for MVP. Looping is currently not part of the MVP - the AI is not currently going to correct itself yet or access other data and do complex things.

---

## 11. Tech Stack

| Component               | Technology                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| Orchestration framework | LangGraph (Python)                                                                             |
| LLM (all nodes, MVP)    | Claude Sonnet 4.6 via AWS Bedrock                                                              |
| Vector DB               | Neon (pgvector)                                                                                |
| Keyword search          | pg_bm25 / ParadeDB                                                                             |
| Hybrid merge            | Reciprocal Rank Fusion (RRF)                                                                   |
| Reranker                | Cohere Rerank v3.5                                                                             |
| Document parsing        | Docling                                                                                        |
| Embedding model         | Existing Enlaye stack (Cohere Embed Multilingual and/or Embed v4 if used to embed project data |

---

## 12. Model Allocation & Optimization Roadmap

### MVP allocation

| Node                                 | Model      | Calls per RAG turn  |
| ------------------------------------ | ---------- | ------------------- |
| Node 1 · Intent routing              | Sonnet 4.6 | 1                   |
| Node 2 · Query purifier              | Sonnet 4.6 | 1                   |
| Node 3b · Mini-synthesis (×N, N=1–5) | Sonnet 4.6 | 1–5                 |
| Node 4 · Synthesize + reflect        | Sonnet 4.6 | 1                   |
| **Total (N=3 sub-queries)**          |            | **~6 Sonnet calls** |
| **Total (N=5 sub-queries)**          |            | **~8 Sonnet calls** |

### v2 optimization candidates

| Node                          | v2 Model                   | Rationale                                                                 |
| ----------------------------- | -------------------------- | ------------------------------------------------------------------------- |
| Node 1 · Intent routing       | Haiku 3.5 or Llama 3.3 70B | Lightweight classification + structured JSON output — low risk            |
| Node 2 · Query purifier       | Haiku 3.5 or Llama 3.3 70B | Instruction-following + query rewriting — low risk                        |
| Node 3b · Mini-synthesis      | **Stays Sonnet 4.6**       | Reads large retrieved context, primary analytical work — quality-critical |
| Node 4 · Synthesize + reflect | **Stays Sonnet 4.6**       | History-aware reasoning, gap analysis, format application — core IP       |

The meaningful cost lever in v2 is Nodes 1 and 2. Moving those to Haiku cuts 2 Sonnet calls per turn regardless of N, with minimal quality risk since both are well-scoped, structured-output tasks.

---

## 13. Build Estimate (1 Week)

Enlaye already has a working hybrid RAG chat. This estimate covers the new orchestration layer only.

| Task                                                             | Effort        |
| ---------------------------------------------------------------- | ------------- |
| LangGraph graph definition + state schema                        | 0.5 days      |
| Node 1 prompt + routing logic + structured output                | 0.5 days      |
| Node 2 prompt + query purifier                                   | 0.5 days      |
| Node 3 wiring (existing RAG plumbed into mini-synthesis prompt)  | 0.5 days      |
| Node 4 synthesize + reflect prompt (core IP, requires iteration) | 2 days        |
| Session memory plumbing + Bedrock messages reconstruction        | 0.5 days      |
| Chat UI updates (collapsible trace, gap display, suggestions)    | 1 day         |
| **Total**                                                        | **~5.5 days** |

Node 4's prompt is allocated 2 days because it is the most consequential component. The existing RAG stack removes Node 3's infrastructure work almost entirely, making this timeline realistic.

---

## 14. Success Criteria (MVP)

A user can:

1. Submit a risk-related query in natural language
2. Receive a grounded answer with clear sourcing, within their selected files
3. See what was searched, what was found, and what is missing
4. Pick a suggested follow-up or rephrase and iterate — without the system looping autonomously
5. Have a coherent multi-turn conversation where prior context is preserved
6. Be guided toward simpler, more retrievable questions when their request is too complex for parallel RAG
7. Complete a meaningful risk query end-to-end in a single session

---

## 15. Future Considerations (Post-MVP)

| Item                               | Notes                                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------------------- |
| Cross-session memory               | Summarized session snapshots per user/project; session schema already designed for this |
| Long-term memory search            | Vector search over prior session summaries for relevant past findings                   |
| Model optimization                 | Nodes 1 and 2 to Haiku/Llama once quality is benchmarked                                |
| Query type classification          | Lookup vs. summarize vs. compare — could further shape Node 2's decomposition strategy  |
| Cross-project search               | Separate metadata routing layer; not in this PRD                                        |
| Streaming responses                | Meaningful UX improvement for Node 4's longer outputs                                   |
| Structured UI for gaps/suggestions | Currently natural language in the answer; could become interactive suggestion chips     |
| Node 4 prompt iteration            | The reflection prompt is living IP — continuous improvement expected post-launch        |

---

## 16. Open Questions

- [ ] What happens when `active_files` is empty — i.e. the user hasn't selected any files? Node 1 should probably detect this and route to `direct` with a nudge to select files, rather than letting Node 2 and 3 fire against an empty corpus. Currently user can’t enter anything into the chat - this orchestration allows us to fix this odd UX choice.
- [ ] What is the acceptable latency target per turn? (N=5 parallel Sonnet calls is the worst case; worth measuring under realistic load)
- [ ] How are sessions identified and stored? (Per user + project + session ID?)
- [ ] Should `suggest_new_chat` be a dismissable nudge or does it reset active files automatically?
- [ ] Should Node 1's `too_complex` routing surface an explicit message to the user, or should it be indistinguishable from a regular direct chat response?
- [ ] When do we allow user to select models or allow Enlaye to smartly route to models?
- [ ] If we get more out of our Converter step with metadata about doc types, summaries, KG entity and relationship mapping, **how** do we update this orchestration to search certain file types or metadata info to answer hard questions (like “what is this project about?”).
- [ ] When and how do we allow the AI to self-correct and create loops?

## 16. First Quick Win for Next Step

---

### Generation Route — Document Completeness Checking (Post-MVP)

**Context:** The `generation` route assembles documents from session memory. If required components were never retrieved in prior RAG turns, the generator has no grounding for those sections.

**Proposed enhancement:** Extend Node 1's generation routing logic with a lightweight document completeness check. Before confirming a `generation` route, Node 1 evaluates whether session history contains sufficient retrieved content to cover the key structural components of the requested document type.

If gaps are detected, Node 1 routes to `direct` instead and tells the user precisely what to retrieve first — citing the missing component and suggesting a concrete retrieval query. Generation is only confirmed when Node 1 assesses session memory as sufficiently grounded.

**What this requires:**

- Node 1's prompt to carry lightweight structural templates for common construction document types (RFI, risk register, clause summary, executive briefing) — enough to know what components are typically required
- These templates grow over time as new document types are added, so this should be maintained as a structured prompt component rather than inline instructions

---

### Node 1 — Updated Output Schema

```python
{
  "route":            str,   # "rag" | "direct" | "generation"
  "suggest_new_chat": bool,
  "direct_reason":    str,   # if route == "direct":
                             # "conversational" | "too_complex" | "topic_change"
  "generation_type":  str,   # if route == "generation":
                             # "rfi" | "risk_register" | "clause_summary" | "executive_briefing"
                             # extensible as new document types are added
  "generation_ready": bool,  # if route == "generation":
                             # true if session memory is sufficiently grounded
                             # false triggers downgrade to "direct" + gap guidance
  "missing_components": list[str]  # if generation_ready == false:
                                   # specific components not found in session history
                                   # e.g. ["cure period clause", "milestone schedule"]
}
```

---

### Node 1 — Updated Routing Prompt Addition

Add this block to the existing Node 1 routing prompt:

```
- "generation": the user is requesting a structured document or artifact
  (e.g. RFI, risk register, clause summary, executive briefing) AND the
  conversation history contains sufficient RAG findings to ground that
  generation.

  Before confirming "generation", check session history against the
  required components for the requested document type:

  RFI:
    - event or issue description (retrieved or user-stated)
    - relevant contract clause reference
    - schedule or cost impact
    - cure period or notice requirements (if applicable)

  Risk register:
    - identified risk events with source references
    - likelihood or impact signals from documents
    - responsible party or contract allocation per risk

  Clause summary:
    - retrieved clause text or paraphrase with source
    - scope of applicability
    - any exceptions or carve-outs

  Executive briefing:
    - project scope or context (retrieved or user-stated)
    - key risk findings from prior RAG turns
    - open items or gaps surfaced in session

  If all required components for the requested document type are
  present in session history, set generation_ready: true.

  If one or more required components are missing, set
  generation_ready: false and list the missing components in
  missing_components. Route to "direct" instead and guide the user
  to retrieve the missing pieces first with a concrete suggested
  query for each missing component.

  If the user requests generation but session history contains no
  prior RAG turns at all, always route to "direct" with
  direct_reason: "too_complex" — do not attempt generation on an
  ungrounded session.
```

---

### Generation Handler

New branch alongside `direct_chat`. Receives:

- Full session memory (grounding material from prior RAG turns)
- Original user message (document type + any format or structural instructions)
- `generation_type` from Node 1 (signals which document template to apply)
- No output token cap — this is the one place in the graph where longer generation is explicitly permitted

**Prompt:**

```
You are a construction risk analyst authoring a professional document
based on research findings from this conversation.

Document type requested: {generation_type}
User request: {message}

Using only the information retrieved and surfaced in the conversation
history, produce the requested document. Apply professional structure
and formatting appropriate for {generation_type}.

Rules:
- Do not introduce any facts not present in prior turns
- Cite sources inline (file name, section, page) for every substantive
  claim — the same sourcing standard as a RAG response
- If a required section cannot be completed from session history,
  mark it explicitly as: [INCOMPLETE — requires: <what is missing>]
  and suggest the retrieval query that would fill it
- Do not fabricate clause language, dates, figures, or party names

Conversation history: {turns}
```

---

### Session Memory — Generation Turns

Generation turns are written to session memory the same way as RAG turns. The `sources` field for a generation turn should be the union of all sources cited across the prior RAG turns that grounded it — not empty. This ensures subsequent turns ("revise section 2", "add the cure period clause we just found") have full sourcing context available.

---

**Why deferred:** Requires Node 1 to carry domain knowledge about document structure, which needs to be curated and maintained per document type. Ship MVP generation with the hard `[INCOMPLETE]` instruction as a fallback safety net — then use observed failure modes to justify building the completeness checker for the document types that matter most.
