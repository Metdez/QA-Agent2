"""Live smoke test for the login + email-2FA reader ONLY (the code we just fixed).

Drives a real non-headless Chromium against real Enlaye + real Outlook webmail via the
deterministic `complete_login` state machine — NO LLM, so it isolates the browser/2FA flow
and burns no OpenRouter tokens. Watch the window; the final status line tells you whether
2FA cleared.

Run:  PYTHONPATH=qa-agent/src .venv/bin/python qa-agent/scripts/live_login_smoke.py
Creds come from qa-agent/logins.md (app login == M365 mailbox login).
"""
import asyncio
from pathlib import Path

from qa_agent.browser.auth_flow import complete_login
from qa_agent.browser.session import BrowserSession
from qa_agent.config import Settings
from qa_agent.inbox import EmailAccount
from qa_agent.obs import configure_logging
from qa_agent.secrets import Credentials

URL = "https://accounts.enlaye.app/sign-in"

# Credentials are read from qa-agent/logins.md (gitignored) so they are NEVER committed.
# Format: lines `Username=...` and `Password=...`.
_LOGINS = Path(__file__).resolve().parents[1] / "logins.md"


def _read_creds() -> tuple[str, str]:
    if not _LOGINS.exists():
        raise SystemExit(f"Missing {_LOGINS} — create it with `Username=...` and `Password=...` lines.")
    fields = {}
    for line in _LOGINS.read_text(encoding="utf-8").splitlines():
        if "=" in line:
            key, _, value = line.partition("=")
            fields[key.strip().lower()] = value.strip()
    try:
        return fields["username"], fields["password"]
    except KeyError as exc:
        raise SystemExit(f"{_LOGINS} is missing a {exc} line.") from exc


USERNAME, PASSWORD = _read_creds()


async def main() -> None:
    settings = Settings()
    settings.headless = False  # show the window
    settings.log_level = "INFO"
    configure_logging(settings.log_level, settings.artifacts_dir)

    session = BrowserSession(headless=False, artifacts_dir=settings.artifacts_dir / "live-smoke")
    session.credentials = Credentials(USERNAME, PASSWORD)
    session.email_account = EmailAccount(
        USERNAME, PASSWORD, settings.imap_host, settings.imap_port
    )
    await session.start()
    try:
        await session.page.goto(URL, wait_until="domcontentloaded")
        status = await complete_login(session, settings)
        print("\n" + "=" * 70)
        print("LOGIN RESULT:", status)
        print("FINAL URL   :", session.page.url)
        print("=" * 70 + "\n", flush=True)
        # Hold the window open briefly so you can eyeball the landed page.
        await session.page.wait_for_timeout(8000)
    finally:
        await session.stop()


if __name__ == "__main__":
    asyncio.run(main())
