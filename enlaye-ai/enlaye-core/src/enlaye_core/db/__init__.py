"""Database connection module using psycopg3 and SQLAlchemy."""

import psycopg
from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from ..lib.config import settings

# SQLAlchemy setup
# Convert postgresql:// to postgresql+psycopg:// for SQLAlchemy
# psycopg3 uses the same URL scheme for both sync and async engines.
db_url = settings.database_url.replace("postgresql://", "postgresql+psycopg://", 1)

# Sync (kept for compatibility with any remaining sync code)
engine = create_engine(db_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Async — use this for all new code
async_engine = create_async_engine(db_url)
SessionFactory = async_sessionmaker[AsyncSession]
AsyncSessionLocal: SessionFactory = async_sessionmaker(
    async_engine, class_=AsyncSession, expire_on_commit=False
)

Base = declarative_base()


def connect():
    """Create a psycopg database connection using database_url from config."""
    return psycopg.connect(settings.database_url)


def get_session():
    """Get a SQLAlchemy session."""
    return SessionLocal()


# Import models to make them available
from .models import (  # noqa: E402
    File,
    ProjectChunk,
    ProjectFileMembership,
    Subchunk,
)

__all__ = [
    "AsyncSessionLocal",
    "Base",
    "File",
    "ProjectChunk",
    "ProjectFileMembership",
    "Subchunk",
    "connect",
    "engine",
    "get_session",
    "SessionLocal",
]
