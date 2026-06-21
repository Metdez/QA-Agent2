import logging
import os
import re
import tempfile
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

import boto3
import botocore.exceptions
from botocore.config import Config
from config import settings
from docling_core.types.doc import DoclingDocument
from enlaye_core.lib.s3 import get_file_key
from memory import cache
from process_document import process_document
from utils.docling import Method

s3_url_regex = re.compile(r"^s3://([^/]+)/(.+)$")

logger = logging.getLogger(__name__)


@dataclass
class S3Url:
    bucket_name: str
    key: str
    filename: str

    def __init__(self, s3_path: str):
        match = s3_url_regex.match(s3_path)
        if not match:
            raise ValueError(f"Invalid S3 URL: {s3_path}")
        self.bucket_name = match.group(1)
        self.key = match.group(2)
        self.filename = os.path.basename(match.group(2))


def _make_boto_config() -> Config:
    return Config(
        region_name=settings.aws_region,
        retries={"max_attempts": 3, "mode": "adaptive"},
        read_timeout=300,
        connect_timeout=60,
    )


@cache
def download_from_s3(s3_path: str) -> Path:
    temp_dir = Path(tempfile.mkdtemp(prefix="s3_download_"))
    url = S3Url(s3_path)
    local_file_path = temp_dir / url.filename

    s3_client = boto3.client("s3", config=_make_boto_config())

    logger.info("Downloading '%s'", s3_path)

    def progress_callback(bytes_transferred):
        logger.debug(f"Downloaded {bytes_transferred} bytes")

    s3_client.download_file(
        url.bucket_name,
        url.key,
        str(local_file_path),
        Callback=progress_callback,
    )

    logger.info("Successfully downloaded to: %s", local_file_path)

    return local_file_path


def get_preprocessed_pdf_key(file_id: UUID) -> str:
    return f"preprocessed/{file_id}.pdf"


def get_docling_cache_key(file_id: UUID) -> str:
    return f"docling/{file_id}.json"


def upload_preprocessed_pdf(file_id: UUID, local_path: Path) -> None:
    """Upload the LibreOffice-converted PDF to S3. Failures are logged and swallowed."""
    try:
        bucket = settings.document_bucket
        key = get_preprocessed_pdf_key(file_id)
        s3_client = boto3.client("s3", config=_make_boto_config())
        s3_client.upload_file(str(local_path), bucket, key)
        logger.info("Uploaded preprocessed PDF to s3://%s/%s", bucket, key)
    except Exception:
        logger.warning(
            "Failed to upload preprocessed PDF to S3 (non-fatal)", exc_info=True
        )


def load_docling_cache(file_id: UUID) -> DoclingDocument | None:
    """Try to fetch a cached DoclingDocument from S3. Returns None on cache miss or failure."""
    try:
        bucket = settings.document_bucket
        key = get_docling_cache_key(file_id)
        s3_client = boto3.client("s3", config=_make_boto_config())
        response = s3_client.get_object(Bucket=bucket, Key=key)
        json_str = response["Body"].read().decode("utf-8")
        logger.info("Loaded docling cache from s3://%s/%s", bucket, key)
        return DoclingDocument.model_validate_json(json_str)
    except botocore.exceptions.ClientError as e:
        if e.response["Error"]["Code"] in ("NoSuchKey", "404"):
            logger.debug("No docling cache found for file_id=%s", file_id)
        else:
            logger.warning(
                "Failed to load docling cache from S3 (non-fatal)", exc_info=True
            )
        return None
    except Exception:
        logger.warning(
            "Failed to load docling cache from S3 (non-fatal)", exc_info=True
        )
        return None


def save_docling_cache(file_id: UUID, document: DoclingDocument) -> None:
    """Serialize and upload a DoclingDocument to S3. Failures are logged and swallowed."""
    try:
        bucket = settings.document_bucket
        key = get_docling_cache_key(file_id)
        json_bytes = document.model_dump_json().encode("utf-8")
        s3_client = boto3.client("s3", config=_make_boto_config())
        s3_client.put_object(
            Bucket=bucket, Key=key, Body=json_bytes, ContentType="application/json"
        )
        logger.info("Saved docling cache to s3://%s/%s", bucket, key)
    except Exception:
        logger.warning("Failed to save docling cache to S3 (non-fatal)", exc_info=True)


def is_s3_path(path: str) -> bool:
    return path.startswith("s3://")


MIME_TO_EXT: dict[str, str] = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "application/vnd.oasis.opendocument.text": "odt",
    "application/vnd.oasis.opendocument.spreadsheet": "ods",
    "application/msword": "doc",
    "application/rtf": "rtf",
    "text/plain": "txt",
    "text/markdown": "md",
    "application/csv": "csv",
    "application/vnd.ms-excel": "xls",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/bmp": "bmp",
    "image/tiff": "tiff",
    "application/vnd.ms-outlook": "msg",
    "application/x-ms-msg": "msg",
    "application/vnd.ms-powerpoint": "ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
    "application/vnd.oasis.opendocument.presentation": "odp",
}


def mime_to_extension(content_type: str) -> str:
    """Convert MIME type to file extension."""
    normalized = content_type.strip().split(";")[0].strip().lower()
    ext = MIME_TO_EXT.get(normalized)
    if ext is None:
        raise ValueError(f"Unsupported content type: {content_type}")
    return ext


def process_document_from_s3(
    file_id: UUID,
    content_type: str,
    method: Method = "tesseract",
):
    """
    Download from S3 (key = file_id, no extension) and process using content_type (MIME).
    Renames the downloaded file with the correct extension before processing.
    """
    file_key = get_file_key(file_id)
    s3_path = f"s3://{settings.document_bucket}/{file_key}"
    downloaded_path = download_from_s3(s3_path)

    # Rename file with correct extension based on MIME type
    extension = mime_to_extension(content_type)
    input_path = downloaded_path.with_suffix(f".{extension}")
    if downloaded_path != input_path:
        downloaded_path.rename(input_path)
        logger.info(f"Renamed file to {input_path.name}")

    return process_document(file_id, input_path, method)
