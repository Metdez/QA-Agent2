import logging
from pathlib import Path
from typing import Callable, Literal

from config import settings
from docling.datamodel import vlm_model_specs
from enlaye_core.bedrock import get_bedrock_config
from docling.datamodel.base_models import InputFormat
from docling.datamodel.document import DoclingDocument
from docling.datamodel.pipeline_options import (
    PdfPipelineOptions,
    TesseractOcrOptions,
    VlmPipelineOptions,
)
from docling.datamodel.pipeline_options_vlm_model import ResponseFormat
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling.pipeline.vlm_pipeline import VlmPipeline
from memory import cache
from vlm.bedrock_pipeline import BedrockVlmPipeline
from vlm.bedrock_vlm_model import BedrockVlmOptions

logger = logging.getLogger(__name__)


@cache
def convert_document(document_path: Path, force_full_page_ocr=False) -> DoclingDocument:
    logger.info(f"Converting document {document_path} with tesseract")

    ocr_options = TesseractOcrOptions(lang=["eng", "fra", "spa"])

    if force_full_page_ocr:
        logger.info("Forcing full page OCR")
        ocr_options.force_full_page_ocr = True

    pipeline_options = PdfPipelineOptions(do_ocr=True, ocr_options=ocr_options)

    converter = DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(
                pipeline_options=pipeline_options,
            )
        }
    )

    return converter.convert(document_path).document


def convert_document_fallback(document_path: Path) -> DoclingDocument:
    return convert_document(document_path, force_full_page_ocr=True)


def convert_document_bedrock(document_path: Path) -> DoclingDocument:
    vision_language_model = get_bedrock_config().vision_language_model

    bedrock_options = BedrockVlmOptions(
        model_id=vision_language_model.model_id,
        region_name=vision_language_model.region,
        temperature=0.0,
        max_tokens=500,
        timeout=90,
        scale=2,
        concurrency=5,
        prompt="This is a page from a construction project documentation. Give a paragraph explaining this page in detail in less than 300 words.",
        response_format=ResponseFormat.MARKDOWN,
    )

    pipeline_options = VlmPipelineOptions(
        vlm_options=bedrock_options,
        enable_remote_services=True,
        force_backend_text=True,
    )

    converter = DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(
                pipeline_cls=BedrockVlmPipeline,
                pipeline_options=pipeline_options,
            )
        }
    )

    return converter.convert(document_path).document


def convert_document_surya(document_path: Path) -> DoclingDocument:
    from docling_surya import SuryaOcrOptions

    pipeline_options = PdfPipelineOptions(
        do_ocr=True,
        ocr_model="suryaocr",
        allow_external_plugins=True,
        ocr_options=SuryaOcrOptions(lang=["en", "fr", "es"]),
    )

    converter = DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline_options),
            InputFormat.IMAGE: PdfFormatOption(pipeline_options=pipeline_options),
        }
    )
    logger.info(f"Converting document {document_path} with surya OCR")

    return converter.convert(document_path).document


def convert_document_granite(document_path: Path) -> DoclingDocument:
    pipeline_options = VlmPipelineOptions(
        vlm_options=vlm_model_specs.GRANITEDOCLING_MLX,
    )

    converter = DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(
                pipeline_cls=VlmPipeline,
                pipeline_options=pipeline_options,
            )
        }
    )

    return converter.convert(document_path).document


Method = Literal["bedrock", "tesseract", "surya", "granite"]

methods: dict[Method, Callable[[Path], DoclingDocument]] = {
    "bedrock": convert_document_bedrock,
    "tesseract": convert_document,
    "surya": convert_document_surya,
    "granite": convert_document_granite,
}

fallbacks: dict[Method, Callable[[Path], DoclingDocument]] = {
    "tesseract": convert_document_fallback,
}
