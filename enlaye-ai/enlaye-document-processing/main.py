import argparse
import logging
from uuid import UUID

import config  # noqa: F401 - imported for logging setup side-effect
from s3 import process_document_from_s3
from utils.docling import methods

logger = logging.getLogger(__name__)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Process a document from S3, saving results to the database."
    )
    parser.add_argument("file_id", help="File ID (UUID)")
    parser.add_argument(
        "content_type",
        help="MIME content type (e.g. application/pdf).",
    )
    parser.add_argument(
        "--method",
        dest="method",
        default="tesseract",
        choices=methods.keys(),
    )

    args = parser.parse_args()

    process_document_from_s3(
        UUID(args.file_id),
        args.content_type,
        method=args.method,
    )
