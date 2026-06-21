from dataclasses import asdict, dataclass
from typing import Optional


@dataclass
class Provenance:
    page: int
    boundingBox: Optional[list[float]]


@dataclass
class TableSubchunk:
    content: str
    page: list[int]
    boundingBox: Optional[list[float]]
    index: int


@dataclass
class Table:
    content: str
    pages: list[int]
    boundingBox: Optional[list[float]]
    subchunks: list[TableSubchunk]
    index: int


@dataclass
class Subchunk:
    content: str
    text_to_embed: str
    headings: list[str]
    provenance: list[Provenance]


@dataclass
class Section:
    content: str
    header: str
    subchunks: list[Subchunk]


@dataclass
class Document:
    fileName: str
    sections: list[Section]
    tables: list[Table]

    def to_dict(self) -> dict:
        """Convert Document to a dictionary for JSON serialization."""
        return asdict(self)
