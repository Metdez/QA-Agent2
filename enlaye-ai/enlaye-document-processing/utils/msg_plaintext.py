import html
import re

# First match wins: keep text *above* this (newest reply is usually on top).
_QUOTED_THREAD_START: tuple[re.Pattern[str], ...] = tuple(
    re.compile(p, re.MULTILINE | re.IGNORECASE)
    for p in (
        r"^[\s\-]*-----Original Message-----",
        r"^[\s\-]*-----Message d'origine-----",
        r"^[\s\-]*-----Mensaje original-----",
        r"^_{20,}\s*$",
        r"^On .+ wrote:\s*$",
        r"^Le .+ a écrit\s*:\s*$",
        r"^El .+ escribió:\s*$",
        r"^From:\s*.+$\n^\s*Sent:\s*",
        r"^De\s*:\s*.+$\n^\s*Envoyé\s*:",
        r"^De\s*:\s*.+$\n^\s*Enviado\s*:",
    )
)


def _html_to_plain(html_str: str) -> str:
    # remove script and style tags
    stripped = re.sub(r"(?is)<(script|style).*?>.*?</\1>", "", html_str)
    # replace <br> tags with newlines
    stripped = re.sub(r"<br\s*/?>", "\n", stripped, flags=re.I)
    # remove all other tags
    stripped = re.sub(r"<[^>]+>", "", stripped)

    return html.unescape(stripped)


def _latest_reply_only(body: str) -> str:
    """
    In reply chains the newest part is usually first; quoted history follows
    delimiters. Return only that top segment (heuristic).
    """
    text = body.replace("\r\n", "\n").replace("\r", "\n")
    if not text.strip():
        return text.strip()

    cut = len(text)
    for pattern in _QUOTED_THREAD_START:
        match = pattern.search(text)
        if match is not None and match.start() < cut:
            cut = match.start()

    if cut < len(text) and cut > 0:
        return text[:cut].rstrip()

    return text.strip()


def _root_message_body(msg: object) -> str:
    """Body for the root .msg only (ignores embedded .msg attachments)."""
    body = getattr(msg, "body", None)
    if isinstance(body, str) and body.strip():
        return _latest_reply_only(body)

    html_body = getattr(msg, "htmlBody", None)
    if html_body is not None:
        raw = str(html_body).strip()
        if raw:
            return _latest_reply_only(_html_to_plain(raw))

    return ""


def format_msg_as_plaintext(msg: object) -> str:
    lines: list[str] = []
    subject = getattr(msg, "subject", None)
    if subject:
        lines.append(f"Subject: {subject}")

    sender = getattr(msg, "sender", None)
    if sender:
        lines.append(f"From: {sender}")

    to = getattr(msg, "to", None)
    if to:
        lines.append(f"To: {to}")

    cc = getattr(msg, "cc", None)
    if cc:
        lines.append(f"Cc: {cc}")

    date = getattr(msg, "date", None)
    if date:
        lines.append(f"Date: {date}")

    lines.append("")
    lines.append(_root_message_body(msg))

    return "\n".join(lines)
