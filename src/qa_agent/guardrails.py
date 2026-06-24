from qa_agent.config import Settings

_DESTRUCTIVE = ("delete", "remove", "archive", "deactivate", "destroy", "purge", "wipe")
_OUTBOUND = ("invite", "send email", "send invite", "share", "billing", "subscribe", "pay ", "checkout")


def classify_action(description: str) -> str:
    """Classify an intended UI action by its visible label/intent."""
    text = description.lower()
    if any(k in text for k in _DESTRUCTIVE):
        return "destructive"
    if any(k in text for k in _OUTBOUND):
        return "outbound"
    return "safe"


def is_allowed(action_type: str, settings: Settings) -> bool:
    if action_type == "destructive":
        return settings.allow_destructive
    if action_type == "outbound":
        return settings.allow_outbound
    return True
