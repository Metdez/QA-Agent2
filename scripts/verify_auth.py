"""Verify the real auth + email-2FA pipeline end-to-end, with NO LLM cost.

Reads qa-agent/logins.md and runs the EXACT production flow the agent uses — the single
deterministic `complete_login` — against Enlaye's sign-in page. It submits the credentials,
detects the emailed-code step, signs in to webmail in a second tab, reads the freshest code,
and enters it. Visible browser so you can watch. Passwords are never printed.

Run:  PYTHONPATH=src ../.venv/bin/python scripts/verify_auth.py
"""

import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from qa_agent.browser.auth_flow import complete_login  # noqa: E402
from qa_agent.browser.session import BrowserSession  # noqa: E402
from qa_agent.config import Settings  # noqa: E402
from qa_agent.inbox import EmailAccount  # noqa: E402
from qa_agent.obs import configure_logging  # noqa: E402
from qa_agent.secrets import Credentials  # noqa: E402

SIGN_IN_URL = "https://accounts.enlaye.app/sign-in"


def _read_logins(path: Path) -> tuple[str, str]:
    data = {}
    for line in path.read_text().splitlines():
        if "=" in line:
            key, val = line.split("=", 1)
            data[key.strip().lower()] = val.strip()
    return data["username"], data["password"]


async def main() -> None:
    settings = Settings()
    configure_logging("DEBUG")  # verbose step-by-step logging to stderr
    user, pw = _read_logins(ROOT / "logins.md")

    print(f"Using login: {user} (password hidden)")
    print(f"Webmail URL: {settings.webmail_url}\n")

    session = BrowserSession(headless=False, artifacts_dir=settings.artifacts_dir / "verify")
    # One credential set serves both the app login and the Outlook mailbox the code lands in.
    session.credentials = Credentials(user, pw)
    session.email_account = EmailAccount(user, pw, settings.imap_host, settings.imap_port)
    await session.start()
    try:
        print("Running the full deterministic login (creds -> email 2FA -> code) ...\n")
        await session.page.goto(SIGN_IN_URL, wait_until="domcontentloaded")
        status = await complete_login(session, settings)
        print(f"Result: {status}\n")
        if "login complete" in status.lower():
            print("✅ Auth + email-2FA pipeline works. A full agent run will clear login.")
        else:
            print("⚠️  Login did not complete. The status above states exactly where it stopped.")
            print("    Common causes: the mailbox needs its own MFA, the code expired, or the")
            print("    code email isn't on outlook.office.com (set QA_WEBMAIL_URL).")
    finally:
        await session.page.wait_for_timeout(2000)
        await session.stop()


if __name__ == "__main__":
    asyncio.run(main())
