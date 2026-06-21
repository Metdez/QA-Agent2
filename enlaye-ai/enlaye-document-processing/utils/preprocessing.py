import logging
import subprocess
from pathlib import Path

import extract_msg
from utils.msg_plaintext import format_msg_as_plaintext

logger = logging.getLogger(__name__)

# File types that need conversion
SPREADSHEET_EXTS = {"ods", "csv", "xls", "xlsm"}
TEXT_EXTS = {
    "odt",
    "doc",
    "docx",
    "rtf",
    "txt",
    "jpg",
    "png",
    "gif",
    "bmp",
    "tiff",
    "pptx",
    "ppt",
    "odp",
}
MSG_EXTS = {"msg"}

# File types that can be processed directly (no conversion needed)
ACCEPTED_OUTPUT_TYPES = {"pdf", "xlsx", "md"}


def preprocess_file(input_path: Path) -> Path:
    """
    Preprocess file by converting it to a supported format if needed.
    Expects input_path to already have the correct file extension.
    Returns path to the processed file.
    """
    if not input_path.exists():
        raise ValueError(f"Input file not found: {input_path}")

    extension = input_path.suffix.lower().lstrip(".")
    if not extension:
        raise ValueError(f"Input file has no extension: {input_path}")

    # Passthrough for accepted output types
    if extension in ACCEPTED_OUTPUT_TYPES:
        return input_path

    # Convert supported formats
    if extension in SPREADSHEET_EXTS:
        logger.info("Converting spreadsheet to XLSX")
        return convert_to_xlsx(input_path)
    elif extension in TEXT_EXTS:
        logger.info("Converting text to PDF")
        return convert_to_pdf(input_path)
    elif extension in MSG_EXTS:
        logger.info("Converting Outlook .msg to PDF")
        return convert_msg_to_pdf(input_path)
    else:
        raise ValueError(f"Input file type not supported: {extension}")


def convert_to_xlsx(input_path: Path) -> Path:
    try:
        return convert_with_libreoffice(input_path, "xlsx")
    except Exception:
        # Fallback to PDF if XLSX conversion fails
        return convert_to_pdf(input_path)


def convert_to_pdf(input_path: Path) -> Path:
    return convert_with_libreoffice(input_path, "pdf")


def convert_msg_to_pdf(input_path: Path) -> Path:
    text_path: Path = input_path.with_suffix(".txt")
    try:
        with extract_msg.openMsg(str(input_path)) as msg:
            text = format_msg_as_plaintext(msg)

        text_path.write_text(text, encoding="utf-8", newline="\n")

        return convert_to_pdf(text_path)
    finally:
        text_path.unlink(missing_ok=True)


def convert_with_libreoffice(
    input: Path,
    output_extension: str,
) -> Path:
    command = [
        "libreoffice",
        "--headless",
        "--convert-to",
        output_extension,
        "--outdir",
        str(input.parent),
        str(input),
    ]
    logger.info("Running LibreOffice command: %s", " ".join(command))

    result = subprocess.run(
        command,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Conversion error: {result.stderr}")

    expected_output = input.with_suffix(f".{output_extension}")

    if not expected_output.exists():
        raise RuntimeError(f"Conversion error: {expected_output} not found")

    logger.info("Conversion successful: %s", expected_output)

    return expected_output
