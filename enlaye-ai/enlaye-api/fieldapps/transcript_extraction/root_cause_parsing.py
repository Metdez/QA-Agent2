from typing import List

from pydantic import BaseModel


class RootCause(BaseModel):
    id: str
    title: str


class RootCauseCategory(BaseModel):
    id: str
    title: str
    rootCauses: List[RootCause]  # Matches the 'rootCauses' key in JSON


class RootCauseResponse(BaseModel):
    results: List[RootCauseCategory]


def parse_root_cause_mapping(raw_data):
    resp = RootCauseResponse.model_validate(raw_data)
    return resp.results


def format_root_cause_mapping(results: list[RootCauseCategory]) -> dict:
    """
    Format root cause mapping data into a structured mapping.
    """
    mapping = {
        category.title: {
            "id": category.id,
            "root_causes": {rc.title: rc.id for rc in category.rootCauses},
        }
        for category in results
    }
    return mapping
