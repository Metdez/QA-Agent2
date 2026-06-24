import logging
from pathlib import Path
from uuid import UUID

import config  # noqa: F401 - imported for logging setup side-effect
from enlaye_core.lib.timed import timed
from memory import cache

# Imported lazily at call time to avoid circular import (s3 imports process_document)
from utils.data import Document, Section, Table
from utils.docling import Method, fallbacks, methods
from utils.export_document import save_document_with_subchunks
from utils.preprocessing import preprocess_file
from utils.tables import process_xlsx
from utils.text_chunking import get_subchunks, group_into_sections

logger = logging.getLogger(__name__)


@cache
@timed
def process_document(
    file_id: UUID,
    input_path: Path,
    method: Method = "tesseract",
):
    """
    Process a document file by converting it to a supported format and extracting content.

    Args:
        file_id: Unique identifier for the file
        input_path: Path to the input file with correct extension
        method: Docling processing method to use
    """
    # Lazy imports to avoid circular dependency (s3.py imports process_document)
    from s3 import load_docling_cache, save_docling_cache, upload_preprocessed_pdf

    if not input_path.is_file():
        raise ValueError("Input path is not a file", input_path)

    preprocessed_path = preprocess_file(input_path)

    # Upload preprocessed PDF when LibreOffice converted a non-PDF file to PDF
    original_ext = input_path.suffix.lower().lstrip(".")
    converted_to_pdf = (
        preprocessed_path.suffix.lower() == ".pdf" and original_ext != "pdf"
    )
    if converted_to_pdf:
        upload_preprocessed_pdf(file_id, preprocessed_path)

    sections: list[Section] = []
    tables: list[Table] = []

    # Route by file extension
    extension = preprocessed_path.suffix.lower().lstrip(".")

    if extension == "xlsx":
        tables = process_xlsx(str(preprocessed_path))

    elif extension in {"pdf", "md"}:
        # Check S3 cache before running expensive OCR
        docling_output = load_docling_cache(file_id)

        if docling_output is None:
            docling_output = methods[method](preprocessed_path)
            save_docling_cache(file_id, docling_output)

        subchunks = get_subchunks(docling_output)

        # If no subchunks were extracted and a fallback method exists, try the fallback
        if len(subchunks) == 0 and fallbacks.get(method):
            logger.warning(
                f"Nothing extracted with {method}, trying again with fallback."
            )
            docling_output = fallbacks[method](preprocessed_path)
            save_docling_cache(file_id, docling_output)
            subchunks = get_subchunks(docling_output)

        # Last hope: try with bedrock if not already tried
        if len(subchunks) == 0 and method != "bedrock":
            logger.error(
                f"Nothing extracted with {method}, trying again with Bedrock VLM."
            )
            docling_output = methods["bedrock"](preprocessed_path)
            save_docling_cache(file_id, docling_output)
            subchunks = get_subchunks(docling_output)
        sections = group_into_sections(subchunks)

    document = Document(
        fileName=input_path.name,
        sections=sections,
        tables=tables,
    )

    save_document_with_subchunks(file_id, document)
