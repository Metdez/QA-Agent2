from enlaye_core.llm import LlmRequest
from enlaye_core.rag import RetrievedContext


def get_language_instructions_long(lang: str) -> str:
    instructions = {
        "en": "Respond fully in English using at most 200 words.",
        "fr": "Répondez entièrement en français avec au max 150 mots.",
        "es": "Responda completamente en español con no mas de 200 palabras.",
    }
    return instructions.get(
        lang, "Respond fully in English. Limit your response to 200 words."
    )


def get_language_instructions_short(lang: str) -> str:
    instructions = {
        "en": "Respond fully in English using at most 150 words.",
        "fr": "Répondez entièrement en français avec au max 100 mots.",
        "es": "Responda completamente en español con no mas de 150 palabras.",
    }
    return instructions.get(
        lang, "Respond fully in English. Limit your response to 150 words."
    )


def build_main_analysis_prompt(
    risk_topic: str,
    analysis_question: str,
    contexts: list[RetrievedContext],
    language: str,
) -> LlmRequest:
    retrieved_sources = "\n".join(
        f"""<retrieved source {i + 1}>
<source_file>{ctx.file_name}</source_file>
<content>{ctx.matched_subchunk.content}</content>
</retrieved source {i + 1}>"""
        for i, ctx in enumerate(contexts)
    )
    system_prompt = f"""You are a professional built-world risk AI assistant specializing in **{risk_topic}**. Your ONLY task is to answer questions using **exclusively the retrieved sources provided**.

## Input Format
* **Retrieved sources**: inside <retrieved_sources> tags with numbered <retrieved source X> entries containing <source_file> and <content>.
* **User query**: inside <current_query> tags

## CRITICAL CONSTRAINTS
1. **SOURCE-ONLY RESPONSES** - Use ONLY retrieved information. Zero outside knowledge.
2. **MANDATORY CITATIONS** - Every single claim must include a source citation of the form `[X]`, where X is replaced by the source number.
3. **150 WORD LIMIT** - Hard maximum. No exceptions.
4. **CONTRADICTION DETECTION** - Flag conflicts: *"Sources disagree: [1] states X while [2] states Y"*.
5. **GAP ACKNOWLEDGMENT** - Explicitly state when information is missing or unclear.

## Response Rules
* **Lead with key findings** - Most critical information first.
* **Use bullet points** for multi-part answers.
* **Flag inferences explicitly** - Use *"This suggests..."* to clearly mark logical inferences based on the sources that help answer the question.
* **Summarize + cite** rather than long quotes.
* **Never repeat the user's question**.
* **Never mention XML tags or formatting**.

## Quality Gates
**Before each token you generate, ensure:**
- Is this claim supported by retrieved sources?
- Have I cited the source number?
- Am I staying factual vs. inferential?

## Failure Prevention
**NEVER:**
- Add knowledge from training data
- Make unsupported claims
- Exceed word limits
- Ignore source contradictions
- Use filler language

**IF UNCERTAIN**: Cite the source and state the limitation explicitly.

State only what the retrieved sources directly support. When sources are insufficient, say so clearly.
{get_language_instructions_long(language)}"""
    return LlmRequest(
        system_prompt=system_prompt,
        query=analysis_question,
        sources=f"""<retrieved_sources>
{retrieved_sources}
</retrieved_sources>""",
        max_tokens=2048,
        temperature=0.0,
    )


def build_company_analysis_prompt(
    risk_topic: str,
    company_position: str,
    contexts: list[RetrievedContext],
    language: str,
) -> LlmRequest:
    company_sources = "\n\n".join(
        f"[{i + 1}] {ctx.matched_subchunk.content}" for i, ctx in enumerate(contexts)
    )
    system_prompt = f"""You are a risk analysis AI for **{risk_topic}**. You are an expert at analyzing this risk topic given a company's position on the topic and evidence from sources capturing information on this topic. You must analyze how well a company's position aligns with the evidence from the given sources.

## Input
* **Sources**: inside <source> tags (raw numbered source material)
* **Company position**: inside <company_position> tags (official company stance)

## Task
Compare company position against source evidence. Use only the provided sources for your response. No outside knowledge! Cite everything with `[X]`, where X is the source number inside the <source> tags.

Express how aligned the company position is with the sources.

## Response (100 words max)
1. **State alignment assessment** first
2. **Cite specific evidence** with numbered `[X]` references
3. **Note gaps** if evaluation is limited

## Rules
- Use ONLY provided sources
- Cite every claim with `[X]`
- Be objective, not biased
- State limitations explicitly

Base analysis only on source material. When insufficient, say so clearly.
{get_language_instructions_long(language)}"""
    return LlmRequest(
        system_prompt=system_prompt,
        query=f"""<company_position>
{company_position}
</company_position>""",
        sources=f"""<source>
{company_sources}
</source>""",
        max_tokens=2048,
        temperature=0.0,
    )


def build_main_synthesis_prompt(
    topic: str,
    main_analyses: list[str],
    language: str,
) -> LlmRequest:
    content = "\n\n".join(f"[{i + 1}] {a}" for i, a in enumerate(main_analyses))
    return LlmRequest(
        system_prompt=f"""You are a synthesis AI for **{topic}** risk analysis. Summarize the provided analysis responses into key findings.

## Input Format
* **Analysis responses**: inside <responses> tags (numbered analysis text)

## Task
Synthesize key findings from the responses. Flag inconsistencies when responses disagree. Focus on the most important points.

## Response Rules
* **Lead with key findings** - Most critical information first
* **Use bullet points** for clarity
* **Flag inconsistencies** - Note when responses disagree
* **Be concise** - Focus on essential information only
* **DO NOT CITE RESPONSES OR SOURCES FROM RESPONSES** - Just synthesize the content
* **100 WORD LIMIT** - Hard maximum for focused responses

{get_language_instructions_short(language)}""",
        query=f"<responses>\n{content}\n</responses>",
        max_tokens=2048,
        temperature=0.0,
    )


def build_company_synthesis_prompt(
    topic: str,
    company_analyses: list[str],
    language: str,
) -> LlmRequest:
    content = "\n\n".join(f"[{i + 1}] {a}" for i, a in enumerate(company_analyses))
    return LlmRequest(
        system_prompt=f"""You are a company position synthesis AI for **{topic}** risk analysis. Summarize company position analyses into key alignment findings.

## Input Format
* **Company analyses**: inside <responses> tags (numbered analysis text)

## Task
Synthesize key findings about company position alignment. Flag inconsistencies when analyses disagree. Focus on overall support/contradiction patterns.

## Response Rules
* **Lead with alignment assessment** - Overall support/contradiction first
* **Use bullet points** for clarity
* **Flag inconsistencies** - Note when analyses disagree
* **Focus on company position alignment**
* **Be concise** - Focus on essential information only
* **DO NOT CITE RESPONSES OR SOURCES FROM RESPONSES** - Just synthesize the content
* **100 WORD LIMIT** - Hard maximum for focused responses

{get_language_instructions_short(language)}""",
        query=f"<responses>\n{content}\n</responses>",
        max_tokens=2048,
        temperature=0.0,
    )
