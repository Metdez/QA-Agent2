from typing import List

from pydantic import BaseModel


class Subtype(BaseModel):
    id: str
    title: str


class IssueType(BaseModel):
    id: str
    title: str
    subtypes: List[Subtype]


class IssueTypesResponse(BaseModel):
    results: List[IssueType]


def parse_issue_types(raw_data):
    """
    Parse raw issue types data into a structured mapping.
    """
    resp = IssueTypesResponse.model_validate(raw_data)
    return resp.results


def format_issue_types(results: list[IssueType]) -> dict:
    """
    Format issue types data into a structured mapping.
    """
    mapping = {
        issue.title: {
            "id": issue.id,
            "subtypes": {sub.title: sub.id for sub in issue.subtypes},
        }
        for issue in results
    }
    return mapping
