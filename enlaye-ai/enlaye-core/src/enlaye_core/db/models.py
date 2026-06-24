"""SQLAlchemy ORM models for document data structures."""

from datetime import datetime
from typing import TypedDict
from uuid import UUID

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    ARRAY,
    DateTime,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PostgresUUID
from sqlalchemy.orm import Mapped, mapped_column

from . import Base


class Provenance(TypedDict):
    """Provenance information for a subchunk."""

    page: int
    bounding_box: list[float] | None


class File(Base):
    """A file with multiple processing runs and their subchunks."""

    __tablename__ = "file"

    file_id: Mapped[UUID] = mapped_column(PostgresUUID(), primary_key=True)
    run_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    pipeline_version: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)


class Subchunk(Base):
    """A subchunk of text from a section."""

    __tablename__ = "subchunk"

    # composite primary key: (file_id, run_id, index)
    file_id: Mapped[UUID] = mapped_column(PostgresUUID(), primary_key=True)
    run_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    index: Mapped[int] = mapped_column(Integer, primary_key=True)
    section_index: Mapped[int] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(Text)
    headings: Mapped[list[str]] = mapped_column(ARRAY(String))
    provenance: Mapped[list[Provenance]] = mapped_column(JSONB)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(1536), nullable=True)

    __table_args__ = (
        ForeignKeyConstraint(
            ["file_id", "run_id"],
            ["file.file_id", "file.run_id"],
        ),
        Index(
            "ix_file_section_index",
            "file_id",
            "run_id",
            "section_index",
        ),
    )


class ProjectFileMembership(Base):
    """Tracks which files belong to which project for the vector index."""

    __tablename__ = "project_file_membership"

    project_id: Mapped[UUID] = mapped_column(PostgresUUID(), primary_key=True)
    file_id: Mapped[UUID] = mapped_column(PostgresUUID(), primary_key=True)


class ProjectChunk(Base):
    """Materialized copy of subchunks scoped to a project for efficient vector search."""

    __tablename__ = "project_chunk"

    project_id: Mapped[UUID] = mapped_column(PostgresUUID(), primary_key=True)
    file_id: Mapped[UUID] = mapped_column(PostgresUUID(), primary_key=True)
    chunk_index: Mapped[int] = mapped_column(Integer, primary_key=True)
    run_id: Mapped[int] = mapped_column(Integer, nullable=False)
    section_index: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    headings: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False)
    provenance: Mapped[list[Provenance]] = mapped_column(JSONB, nullable=False)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(1536), nullable=True)

    __table_args__ = {"postgresql_partition_by": "LIST (project_id)"}
