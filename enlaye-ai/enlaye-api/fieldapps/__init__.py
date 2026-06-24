import logging

from fastapi import APIRouter, HTTPException
from metrics import Metrics, add_as_llm_metric

from .query_generation import QueryGenerationInputBody as QueryInputBody
from .query_generation import QueryGenerationOutputBody as QueryOutputBody
from .query_generation import process_query_generation
from .transcript_extraction import TranscriptExtractionInput as TranscriptInputBody
from .transcript_extraction import TranscriptExtractionOutput as TranscriptOutputBody
from .transcript_extraction import process_transcript

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/issues/transcript", response_model=TranscriptOutputBody)
def transcript(body: TranscriptInputBody):
    try:
        add_as_llm_metric(body.metrics)

        return process_transcript(body)
    except ValueError as e:
        logger.error(f"Error processing transcript: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/issues/queries", response_model=QueryOutputBody)
def queries(body: QueryInputBody):
    try:
        add_as_llm_metric(body.metrics)

        return process_query_generation(body)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
