from typing import Literal

from pydantic import BaseModel

from enlaye_core.utils import Message

# "llama" is accepted for backward compatibility and uses the same Haiku path as "haiku".
ModelChoice = Literal["sonnet", "haiku", "llama"]


class LlmRequest(BaseModel):
    system_prompt: str
    query: str
    sources: str | None = None
    conversation_history: list[Message] | None = None
    max_tokens: int = 2048
    temperature: float = 0.0
