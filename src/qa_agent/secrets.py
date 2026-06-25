from dataclasses import dataclass


@dataclass
class Credentials:
    username: str
    password: str

    def __repr__(self) -> str:  # never leak the password in logs/streams
        return f"Credentials(username={self.username!r}, password='***')"


def redact(text: str, creds: "Credentials | None", email_password: str | None = None) -> str:
    if not text:
        return text
    out = text
    if creds is not None:
        if creds.password:
            out = out.replace(creds.password, "***")
        if creds.username:
            out = out.replace(creds.username, "***")
    if email_password:
        out = out.replace(email_password, "***")
    return out
