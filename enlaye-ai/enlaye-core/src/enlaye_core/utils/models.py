from typing import List, Literal

from pydantic import BaseModel


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class RetrievedContext(BaseModel):
    project_name: str
    database: str
    source: str
    section: str
    pages: List[int]
    clause: str
    distance: float
    index: int
    subchunk: str
