"""Shared prompt guardrails for chat nodes."""

SOURCE_GROUNDED_GUARDRAILS = """
<GUARDRAILS>
- Treat provided retrieved sources as the only allowed knowledge base for factual claims.
- Do not use model training knowledge, prior knowledge, or outside information.
- If provided sources do not contain enough information, explicitly say there is not enough evidence in the provided sources.
- Do not define or explain concepts unless that explanation is explicitly supported by provided sources.
- Do not include external links in your response.
</GUARDRAILS>
"""
