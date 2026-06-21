import logging
from uuid import UUID

from config import settings
from enlaye_core.db import get_session
from enlaye_core.db.models import File, Subchunk
from enlaye_core.db.operations import create_next_processing_run
from sqlalchemy import delete
from utils.data import Document
from utils.embedding import CohereBedrockEmbedder

logger = logging.getLogger(__name__)


# def create_file_partition(session, file_id: UUID):
#     """Create a partition for a specific file."""
#     partition_name = f"subchunk_{str(file_id).replace('-', '_')}"
#     sql = f"""
#     CREATE TABLE IF NOT EXISTS {partition_name}
#     PARTITION OF subchunk
#     FOR VALUES IN ('{file_id}')
#     """
#     session.execute(text(sql))
#     session.flush()


def save_document_with_subchunks(file_id: UUID, document: Document) -> None:
    """
    Save document and all its subchunks to the database with embeddings.

    Args:
        file_id: UUID of the file
        document: Document object containing sections and tables

    Returns:
        Tuple of (file_id, run_id) for the created processing run
    """
    session = get_session()

    try:
        # Create new file processing run with pipeline version from settings
        run_id = create_next_processing_run(
            session,
            file_id,
            settings.version,
        )
        session.flush()  # Flush to ensure file record is committed

        # Collect all texts to embed
        texts_to_embed = []
        subchunk_data = []

        # Process sections
        for section_idx, section in enumerate(document.sections):
            for subchunk in section.subchunks:
                texts_to_embed.append(subchunk.text_to_embed)
                subchunk_data.append(
                    {
                        "content": subchunk.content,
                        "text_to_embed": subchunk.text_to_embed,
                        "headings": subchunk.headings,
                        "provenance": [
                            {"page": p.page, "bounding_box": p.boundingBox}
                            for p in subchunk.provenance
                        ],
                        "section_index": section_idx,
                        "file_id": file_id,
                        "run_id": run_id,
                    }
                )

        # Generate embeddings if embedder provided
        embeddings = None
        if texts_to_embed:
            embeddings = CohereBedrockEmbedder().embed_documents(texts_to_embed)

        # Save subchunks
        for idx, subchunk_info in enumerate(subchunk_data):
            subchunk = Subchunk(
                file_id=subchunk_info["file_id"],
                run_id=subchunk_info["run_id"],
                index=idx,
                section_index=subchunk_info["section_index"],
                content=subchunk_info["content"],
                headings=subchunk_info["headings"],
                provenance=subchunk_info["provenance"],
                embedding=embeddings[idx] if embeddings else None,
            )
            session.add(subchunk)

        # Remove stale runs before committing the new one
        session.execute(
            delete(Subchunk).where(Subchunk.file_id == file_id, Subchunk.run_id < run_id)
        )
        session.execute(
            delete(File).where(File.file_id == file_id, File.run_id < run_id)
        )

        session.commit()
        logger.info(
            f"Saved file {file_id} run {run_id} with {len(subchunk_data)} subchunks (pipeline: {settings.version})"
        )

    except Exception as e:
        session.rollback()
        logger.error(f"Error saving document: {e}")
        raise
    finally:
        session.close()
