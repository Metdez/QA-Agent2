"""Middleware that keeps only the last N image content-blocks in the messages sent to the model,
so a long QA run with one screenshot per step does not grow the prompt unboundedly. Full history
(including all images) stays in graph state; this only trims the per-call request."""
from langchain.agents.middleware.types import AgentMiddleware


def _has_image(content) -> bool:
    return isinstance(content, list) and any(
        isinstance(b, dict) and b.get("type") == "image_url" for b in content)


def _strip_images_except_last(messages: list, keep: int) -> list:
    """Return a new message list where image_url blocks are removed from all but the last `keep`
    messages that carry images. Text blocks are preserved."""
    image_idxs = [i for i, m in enumerate(messages) if _has_image(getattr(m, "content", None))]
    keep_set = set(image_idxs[-keep:]) if keep > 0 else set()
    out = []
    for i, m in enumerate(messages):
        if i in image_idxs and i not in keep_set:
            kept = [b for b in m.content if not (isinstance(b, dict) and b.get("type") == "image_url")]
            kept.append({"type": "text", "text": "[older screenshot omitted to save context]"})
            out.append(m.model_copy(update={"content": kept}))
        else:
            out.append(m)
    return out


class ImageTrimMiddleware(AgentMiddleware):
    """Trim stale screenshot images from the model request (keeps the latest `keep`)."""

    def __init__(self, keep: int = 2):
        super().__init__()
        self.keep = keep

    async def awrap_model_call(self, request, handler):
        trimmed = _strip_images_except_last(list(request.messages), self.keep)
        return await handler(request.override(messages=trimmed))
