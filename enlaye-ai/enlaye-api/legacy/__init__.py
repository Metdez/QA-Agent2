from dataclasses import dataclass

from enlaye_core.legacy.compare_project import (
    CompareProjectResult,
    RetrievedContextItem,
    compare_project,
)
from enlaye_core.legacy.janin_rex_rag import JaninRexRagResult, ask_janin_rex_rag
from enlaye_core.legacy.janin_rex_rag_compare import (
    JaninRexRagCompareResult,
    ask_janin_rex_rag_compare,
)
from enlaye_core.legacy.orb_procedure_assistant import (
    OrbProcedureAssistantResult,
    ask_orb_procedure_assistant,
)
from enlaye_core.utils.models import Message
from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(tags=["legacy"])


@router.post("/compare-project")
def compare_project_handler(
    projects: list[str],
    messages: list[Message],
    retrieved_context: list[RetrievedContextItem],
) -> CompareProjectResult:
    return compare_project(projects, messages, retrieved_context)


class OrbProcedureAssistantInput(BaseModel):
    messages: list[Message]


@router.post("/orb-procedure-assistant")
def orb_procedure_assistant_handler(
    input: OrbProcedureAssistantInput,
) -> OrbProcedureAssistantResult:
    return ask_orb_procedure_assistant(input.messages)


class JaninRexRagInput(BaseModel):
    messages: list[Message]
    checkbox_info: str


@router.post("/janin-rex-rag")
def janin_rex_rag_handler(input: JaninRexRagInput) -> JaninRexRagResult:
    return ask_janin_rex_rag(input.messages, input.checkbox_info)


class JaninRexRagCompareInput(BaseModel):
    messages: list[Message]
    body: str


@router.post("/janin-rex-rag-compare")
def janin_rex_rag_compare_handler(
    input: JaninRexRagCompareInput,
) -> JaninRexRagCompareResult:
    return ask_janin_rex_rag_compare(input.messages, input.body)


class EmbedInput(BaseModel):
    query: str


@dataclass
class EmbedOutput:
    embedding: list[float]
