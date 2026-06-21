from typing import List

import ftfy
import pandas as pd
from utils.data import Table, TableSubchunk

WINDOW_SIZE = 2048  # Maximum character length per sub-chunk
WINDOW_FLEX = (
    0.25  # Percentage of the window to use when looking for optimal split points
)
SECTION_SIZE = 100000  # Maximum character length per section chunk
SECTION_FLEX = (
    0.1  # Percentage of the section size to look back for optimal split points
)


def clean_text_for_json(text):
    """
    Clean text for safe JSON serialization using ftfy.
    Preserves Unicode characters like accents.

    Args:
        text: The text to clean
    Returns:
        str: Cleaned text safe for JSON serialization with Unicode preserved
    """
    if not isinstance(text, str):
        return text
    text = text.strip()
    fixed = ftfy.fix_text(text)
    return fixed


def split_text_by_section_size(
    text, section_size=SECTION_SIZE, section_flex=SECTION_FLEX
):
    if len(text) <= section_size:
        return [text]
    start = 0
    result = []
    while start < len(text):
        end = min(start + section_size, len(text))
        window_start = max(start, end - int(section_size * section_flex))
        window_text = text[window_start:end]
        split_pos = -1
        # Try to find a newline from the back of window_text
        newline_pos = window_text.rfind("\n")
        if newline_pos != -1:
            split_pos = window_start + newline_pos + 1
        else:
            # If no newline, try to find a period
            period_pos = window_text.rfind(".")
            if period_pos != -1:
                split_pos = window_start + period_pos + 1
        if split_pos == -1 or split_pos <= start:
            split_pos = end
        result.append(text[start:split_pos].rstrip())
        start = split_pos
    return result


def create_subchunks_from_text(text: str, page_number: int) -> List[TableSubchunk]:
    """
    Create windowed subchunks from text content.
    Uses WINDOW_SIZE and WINDOW_FLEX for splitting on sentence boundaries.
    """
    subchunks = []
    start = 0
    index = 0

    while start < len(text):
        end = min(start + WINDOW_SIZE, len(text))

        # If we're at the end, just take the rest
        if end == len(text):
            chunk_text = text[start:end].strip()
            if chunk_text:
                subchunks.append(
                    TableSubchunk(
                        content=chunk_text,
                        page=[page_number],
                        boundingBox=None,
                        index=index,
                    )
                )
            break

        # Look for a good split point in the flex zone
        flex_start = end - int(WINDOW_SIZE * WINDOW_FLEX)
        window_text = text[flex_start:end]

        split_pos = -1
        # Try period first
        period_pos = window_text.rfind(".")
        if period_pos != -1:
            split_pos = flex_start + period_pos + 1
        else:
            # Try semicolon for table data
            semicolon_pos = window_text.rfind(";")
            if semicolon_pos != -1:
                split_pos = flex_start + semicolon_pos + 1
            else:
                # Fall back to whitespace
                space_pos = window_text.rfind(" ")
                if space_pos != -1:
                    split_pos = flex_start + space_pos + 1

        # If no good split point found, just use the hard boundary
        if split_pos == -1 or split_pos <= start:
            split_pos = end

        chunk_text = text[start:split_pos].strip()
        if chunk_text:
            subchunks.append(
                TableSubchunk(
                    content=chunk_text,
                    page=[page_number],
                    boundingBox=None,
                    index=index,
                )
            )
            index += 1

        start = split_pos

    return subchunks


def process_xlsx(file_path: str) -> List[Table]:
    """
    Process an XLSX file and return a list of Table objects.
    Each sheet is treated as a separate table, using sheet index as the page number.

    Args:
        file_path: Path to the XLSX file

    Returns:
        List of Table objects with subchunks
    """
    xls = pd.ExcelFile(file_path)
    tables = []

    for sheet_idx, sheet_name in enumerate(xls.sheet_names):
        # Read the sheet
        df = pd.read_excel(xls, sheet_name=sheet_name)
        df = df.loc[:, ~df.columns.duplicated()]  # Remove duplicate columns

        # Convert to rows
        dict_rows: list[dict] = df.to_dict(orient="records")  # type: ignore

        # Build table content
        if len(dict_rows) == 0:
            # Only headers, no data
            headers = list(df.columns)  # type: ignore
            content = ";".join(str(h) for h in headers)
        else:
            # Multiple rows - format as key:value pairs
            content_lines = [
                ";".join(
                    [
                        f'"{clean_text_for_json(str(v))}"'
                        if not isinstance(k, str) or k.startswith("Unnamed")
                        else f'"{k}":"{clean_text_for_json(str(v))}"'
                        for k, v in row.items()
                        if pd.notna(v)
                        and str(v).strip() != ""
                        and str(v).strip() != "nan"
                    ]
                )
                for row in dict_rows
            ]
            content = "\n".join(content_lines) if content_lines else "[Empty table]"

        # Create subchunks using windowed chunking
        # Use sheet index as page number (0-indexed)
        subchunks = create_subchunks_from_text(content, sheet_idx)

        # Create the Table object
        table = Table(
            content=content,
            pages=[sheet_idx],  # Sheet index as page
            boundingBox=None,  # No spatial data for XLSX
            subchunks=subchunks,
            index=sheet_idx,
        )
        tables.append(table)

        print(
            f"Processed sheet '{sheet_name}' (index {sheet_idx}): {len(dict_rows)} rows, {len(subchunks)} subchunks",
            flush=True,
        )

    return tables
