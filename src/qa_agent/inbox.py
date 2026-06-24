"""Email-based 2FA support.

When a login flow emails a one-time verification code, the deterministic login flow
(browser/auth_flow.py) reads it. The primary path is browser-based webmail (browser_email.py);
these IMAP helpers are the secondary path for mailboxes that allow basic auth / app passwords
(e.g. Gmail). `extract_code` is shared by both.

Security: the email password lives in-memory on the BrowserSession for the run only. It is
NEVER logged or sent to the LLM. Only the extracted, transient one-time code is returned to
the agent so it can type it into the verification field.

Why IMAP (not Microsoft Graph): Graph requires an OAuth app registration, which is
impossible with a password typed into a local form. IMAP works with the email login (or an
app password) the operator supplies. Host defaults to Outlook/Office 365 and is overridable
(e.g. imap.gmail.com) via QA_IMAP_HOST / QA_IMAP_PORT.
"""

import asyncio
import email
import imaplib
from dataclasses import dataclass
from email.header import decode_header
from email.message import Message
import re

DEFAULT_IMAP_HOST = "outlook.office365.com"
DEFAULT_IMAP_PORT = 993

# 4–8 standalone digits are the common email-OTP shape.
_CODE_RE = re.compile(r"(?<!\d)(\d{4,8})(?!\d)")
# A digit run sitting right after a code-ish word — strongly preferred to avoid years/ids.
_CODE_NEAR_RE = re.compile(r"(?:code|otp|password|passcode|pin)\D{0,20}(\d{4,8})", re.I)
# Subject/body must look like a verification email before we trust any number in it.
_HINT_RE = re.compile(
    r"(verif|code|sign[\s-]?in|log[\s-]?in|security|one[\s-]?time|otp|2fa|two[\s-]?factor|access)",
    re.I,
)


@dataclass
class EmailAccount:
    address: str
    password: str
    imap_host: str = DEFAULT_IMAP_HOST
    imap_port: int = DEFAULT_IMAP_PORT

    def __repr__(self) -> str:  # never leak the password in logs/streams
        return (
            f"EmailAccount(address={self.address!r}, password='***', "
            f"imap_host={self.imap_host!r})"
        )


def _decode_subject(raw: str) -> str:
    try:
        parts = decode_header(raw)
        out = []
        for text, enc in parts:
            if isinstance(text, bytes):
                out.append(text.decode(enc or "utf-8", "replace"))
            else:
                out.append(text)
        return "".join(out)
    except Exception:
        return raw or ""


def _body_text(msg: Message) -> str:
    """Best-effort plain-text body (falls back to HTML), tolerant of decode errors."""
    plain, html = [], []
    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            if ctype not in ("text/plain", "text/html"):
                continue
            try:
                payload = part.get_payload(decode=True)
                if payload is None:
                    continue
                text = payload.decode(part.get_content_charset() or "utf-8", "replace")
            except Exception:
                continue
            (plain if ctype == "text/plain" else html).append(text)
    else:
        try:
            payload = msg.get_payload(decode=True)
            if payload is not None:
                plain.append(payload.decode(msg.get_content_charset() or "utf-8", "replace"))
        except Exception:
            plain.append(str(msg.get_payload()))
    return "\n".join(plain or html)


def extract_code(subject: str, body: str) -> str | None:
    """Pull a 4–8 digit verification code from an email, or None if it isn't a code email.

    Gated on a verification hint so unrelated numbers (invoice totals, years) don't match.
    Prefers digits adjacent to a 'code'/'otp' word, then any standalone 4–8 digit run.
    """
    subject = subject or ""
    body = body or ""
    if not (_HINT_RE.search(subject) or _HINT_RE.search(body)):
        return None
    for text in (subject, body):
        m = _CODE_NEAR_RE.search(text)
        if m:
            return m.group(1)
    for text in (subject, body):
        m = _CODE_RE.search(text)
        if m:
            return m.group(1)
    return None


def _fetch_code_blocking(account: EmailAccount, max_messages: int = 12) -> str | None:
    """Synchronous IMAP read of the most recent messages; returns a code or None.

    Run via asyncio.to_thread — imaplib is blocking. Raises on connect/auth failure so the
    caller can surface a clear (password-redacted) error.
    """
    M = imaplib.IMAP4_SSL(account.imap_host, account.imap_port)
    try:
        M.login(account.address, account.password)
        M.select("INBOX")
        typ, data = M.search(None, "ALL")
        if typ != "OK" or not data or not data[0]:
            return None
        ids = data[0].split()
        for num in reversed(ids[-max_messages:]):  # newest first
            typ, msg_data = M.fetch(num, "(RFC822)")
            if typ != "OK" or not msg_data or not msg_data[0]:
                continue
            msg = email.message_from_bytes(msg_data[0][1])
            code = extract_code(_decode_subject(msg.get("Subject", "")), _body_text(msg))
            if code:
                return code
        return None
    finally:
        try:
            M.logout()
        except Exception:
            pass


async def get_verification_code(
    account: EmailAccount, *, timeout_s: float = 90.0, poll_interval_s: float = 5.0
) -> str | None:
    """Poll the inbox until a verification code arrives or the timeout elapses."""
    loop = asyncio.get_running_loop()
    deadline = loop.time() + timeout_s
    while True:
        code = await asyncio.to_thread(_fetch_code_blocking, account)
        if code:
            return code
        if loop.time() >= deadline:
            return None
        await asyncio.sleep(poll_interval_s)
