import logging
import re

import ftfy
from docling_core.transforms.chunker.doc_chunk import DocChunk
from docling_core.transforms.chunker.hybrid_chunker import HybridChunker
from docling_core.transforms.chunker.tokenizer.base import BaseTokenizer
from docling_core.types.doc.document import DoclingDocument
from transformers import AutoTokenizer, PreTrainedTokenizer

from utils.data import Provenance, Section, Subchunk

logger = logging.getLogger(__name__)

MAX_LENGTH = 8000


def sanitize_text(text):
    if not isinstance(text, str):
        return text
    return ftfy.fix_text(text.strip())


class CohereBedrockTokenizer(BaseTokenizer):
    """
    Custom tokenizer for Cohere embed-multilingual-v3.
    Uses the HuggingFace Cohere tokenizer for token counting.
    """

    def __init__(self):
        self._max_tokens = 1024

    def count_tokens(self, text: str) -> int:
        return len(self.get_tokenizer().encode(text, add_special_tokens=True))

    def get_max_tokens(self) -> int:
        return self._max_tokens

    def get_tokenizer(self) -> PreTrainedTokenizer:
        if not hasattr(self, "_tokenizer"):
            self._tokenizer = AutoTokenizer.from_pretrained(
                "Cohere/Cohere-embed-multilingual-v3.0"
            )

        return self._tokenizer


def extract_chunk_provenance(doc_chunk: DocChunk) -> list[Provenance]:
    """
    Extract page numbers and bounding box from a DocChunk.

    Returns:
        Tuple of (pages, bbox):
        - pages: List of page numbers where chunk appears
        - bbox: [left, top, right, bottom] or None if not available
    """
    return [
        Provenance(page=prov.page_no, boundingBox=list(prov.bbox.as_tuple()))
        for item in doc_chunk.meta.doc_items
        for prov in item.prov
    ]


def remove_excessive_repeats(input_string):
    """
    Removes characters that are continuously repeated more than 3 times,
    keeping a maximum of 3 consecutive occurrences.
    """
    # Pattern explanation:
    # (.)        - Capture any character (except newline) into group 1.
    # \\1{3,}    - Match group 1 repeated 3 or more additional times consecutively.
    # The replacement '\\1\\1\\1' keeps the original character three times.
    output = re.sub(r"(.)\1{3,}", r"\1\1\1", input_string)
    return output


tokenizer = CohereBedrockTokenizer()
chunker = HybridChunker(tokenizer=tokenizer)


def get_subchunks(doc: DoclingDocument):
    chunks = chunker.chunk(dl_doc=doc)
    results: list[Subchunk] = []

    different = 0
    for chunk in chunks:
        sanitized = sanitize_text(chunk.text)
        if sanitized != chunk.text:
            different += 1
            chunk.text = sanitized

        contextualized_text = chunker.contextualize(chunk=chunk)
        if len(contextualized_text) > MAX_LENGTH:
            c = remove_excessive_repeats(chunk.text)
            if len(c) > MAX_LENGTH:
                logger.error("Chunk larger than %d (%d): %s", MAX_LENGTH, len(c), c)
                c = c[:MAX_LENGTH]
            contextualized_text = c

        subchunk = Subchunk(
            content=chunk.text,
            provenance=extract_chunk_provenance(DocChunk.model_validate(chunk)),
            headings=chunk.meta.headings
            if hasattr(chunk.meta, "headings") and chunk.meta.headings
            else [],
            text_to_embed=contextualized_text,
        )
        results.append(subchunk)

    if different > 0:
        logger.warning(
            "⚠️ Sanitized text is different from original text %d/%d times",
            different,
            len(results),
        )
    return results


def group_into_sections(subchunks: list[Subchunk]) -> list[Section]:
    """
    Group subchunks by their headings into sections.

    Args:
        subchunks: List of subchunks to group

    Returns:
        List of sections with concatenated headings as headers and
        concatenated subchunk content
    """
    if not subchunks:
        return []

    sections: list[Section] = []
    current_heading_key: tuple[str, ...] | None = None
    current_group: list[Subchunk] = []

    for subchunk in subchunks:
        # Convert headings list to tuple for use as grouping key
        heading_key = tuple(subchunk.headings)

        # If we encounter a new heading group, save the previous one
        if heading_key != current_heading_key:
            if current_group:
                # Create section from previous group
                header = "/".join(current_heading_key) if current_heading_key else ""
                content = "\n\n".join(chunk.content for chunk in current_group)
                sections.append(
                    Section(header=header, content=content, subchunks=current_group)
                )

            # Start new group
            current_heading_key = heading_key
            current_group = [subchunk]
        else:
            # Add to current group
            current_group.append(subchunk)

    # Don't forget the last group
    if current_group:
        header = "/".join(current_heading_key) if current_heading_key else ""
        content = "\n\n".join(chunk.content for chunk in current_group)
        sections.append(
            Section(header=header, content=content, subchunks=current_group)
        )

    return sections
