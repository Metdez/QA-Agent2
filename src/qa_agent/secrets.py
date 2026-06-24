from dataclasses import dataclass


@dataclass
class Credentials:
    username: str
    password: str

    def __repr__(self) -> str:  # never leak the password in logs/streams
        return f"Credentials(username={self.username!r}, password='***')"


def redact(text: str, creds: "Credentials | None") -> str:
    if not creds or not creds.password:
        return text
    return text.replace(creds.password, "***")
