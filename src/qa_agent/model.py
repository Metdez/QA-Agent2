from langchain_openai import ChatOpenAI

from qa_agent.config import Settings


def build_model(settings: Settings) -> ChatOpenAI:
    """Build a vision-capable chat model routed through OpenRouter.

    We pass a pre-initialized ChatOpenAI (not the bare 'openai:...' string) so the
    request hits OpenRouter's chat-completions endpoint, not OpenAI's Responses API.
    """
    return ChatOpenAI(
        model=settings.model,
        base_url=settings.openrouter_base_url,
        api_key=settings.openrouter_key,
        temperature=0,
        max_tokens=settings.max_tokens,
    )
