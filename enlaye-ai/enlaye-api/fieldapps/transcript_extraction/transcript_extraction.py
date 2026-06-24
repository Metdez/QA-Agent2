import json
import logging
import re
from datetime import datetime
from pathlib import Path

import pytz
from enlaye_core.bedrock import get_bedrock_config
from enlaye_core.llm.invoke_model import anthropic_response_text, invoke_model
from metrics import Metrics
from pydantic import BaseModel

from .due_date_extraction import extract_due_date
from .due_date_parser import extract_due_datetime
from .issue_type_parsing import IssueType, format_issue_types
from .root_cause_parsing import RootCauseCategory, format_root_cause_mapping

logger = logging.getLogger()
logger.setLevel(logging.INFO)

script_dir = Path(__file__).parent

# --- Load and parse data ---
with open(script_dir / "enlaye_risk_defs.json") as f:
    ENLAYE_RISKS = json.load(f)

POTENTIAL_RISKS = [item["Potential Risk"] for item in ENLAYE_RISKS]


# --- Prompts ---

# Enlaye Risk Prompts
potential_risk_list = "\n".join([f"- {pr}" for pr in POTENTIAL_RISKS])
system_prompt_enlaye = f"""
You are a construction risk analyst. You will be provided with a user's freeform construction issue description.

Task: Match the issue to the most similar Potential Risk:

{potential_risk_list}

Respond ONLY in JSON:
{{
    "Potential Risk": "<Potential Risk>"
}}
"""
few_shots_enlaye = [
    {
        "input": "Due to an unexpected supplier backlog, the delivery of HVAC units is delayed by three weeks, which might affect the timeline for interior finishes.",
        "output": {"Potential Risk": "Late deliveries of key materials or equipment"},
    },
    {
        "input": "Last week's audit revealed that several toolbox talks were held but not formally documented, raising compliance concerns.",
        "output": {"Potential Risk": "Failure to record toolbox talks"},
    },
]

# --- System Prompts requiring external inputs from event body ---


# System Prompt for Info Extraction of transcript and/or user notes
def generate_system_prompt_info():
    system_prompt_info = """
You are a helpful assistant. You will be provided with a user's freeform construction issue description.

### Your Task:
You are a helpful assistant. You will be provided with a user's freeform construction issue description.

### Your Task:
Extract the following information from the text:
1. **Location details** mentioned in the text (as a string). If no location is mentioned, return an empty string.
2. **Names of people involved in the project who should be kept in the loop about this issue** (as a list of strings). Exclude inspectors, regulators, or unnamed roles like "foreman" unless a real name is provided.
3. **i18n**: Use the same language as the issue description for the location.

### Response Format:
Respond ONLY with the following JSON format:
{
    "location": "<location details or empty string>",
    "names": ["<name1>", "<name2>", ...]
}

Do not include any commentary or explanation.
"""
    return system_prompt_info


def generate_few_shots_info():
    few_shots_info = [
        {
            "input": "John and Sarah were inspecting the south wing yesterday for compliance.",
            "output": {"location": "south wing", "names": ["John", "Sarah"]},
        },
        {
            "input": "During inspection, John from structural engineering flagged an alignment issue.",
            "output": {"location": "", "names": ["John"]},
        },
        {
            "input": "The fire inspector flagged an issue on the rooftop, but no project team was present.",
            "output": {"location": "rooftop", "names": []},
        },
    ]
    return few_shots_info


# System Prompt for Issue Type Classification (ACC)
def generate_issue_type_prompt(issue_mapping):
    prompt = """
You are a helpful assistant. You will be provided with a user's freeform construction issue description.

### Your Task:
For each input description, perform ALL of the following tasks and return a SINGLE JSON object:

1. **Generate an appropriate title and description for the issue. Limit your title to 10 words and description to 50 words. Don't include any extra commentary or explanations.**

2. **Classify the issue into a construction issue type and subtype** using the Autodesk Construction Cloud schema:
3. **i18n**: Use the same language as the issue description for the title and description.
"""
    for issue_type, data in issue_mapping.items():
        prompt += f"\n- **{issue_type}**\n"
        for subtype in data["subtypes"]:
            prompt += f"  - {subtype}\n"

    prompt += """
### Response Format
Return ONLY a JSON object in this exact format:

{
    "title": "<title>",
    "description": "<description>",
    "issue type": "<issue type>",
    "subtype": "<subtype>"
}

- You must select valid pairings for issue type and subtype.
- Do NOT generate commentary or any text outside the JSON object.
"""
    return prompt.strip()


def generate_few_shots_issue_type():
    combined_few_shots = [
        {
            "input": "The site has been cited for improper storage of flammable materials.",
            "output": {
                "title": "Site Safety Citation for Flammable Storage",
                "description": "The construction site was cited for improper storage of flammable materials.",
                "issue type": "Safety",
                "subtype": "Safety Infraction",
            },
        },
        {
            "input": "There is a conflict between the plumbing line and the structural beam in the ceiling space.",
            "output": {
                "title": "Plumbing and Structural Clash",
                "description": "A spatial conflict was identified where plumbing lines interfere with a structural beam in the ceiling space.",
                "issue type": "Coordination",
                "subtype": "Clash",
            },
        },
        {
            "input": "Client wants us to switch the flooring material in the lobby to marble.",
            "output": {
                "title": "Client Request for Flooring Change",
                "description": "The client has requested to change the specified lobby flooring material to marble.",
                "issue type": "Design",
                "subtype": "Client Feedback",
            },
        },
        {
            "input": "There's some graffiti on the building exterior that needs to be cleaned before handover.",
            "output": {
                "title": "Graffiti Removal Required Before Handover",
                "description": "Graffiti was found on the building exterior, which must be cleaned before handover.",
                "issue type": "Punch List",
                "subtype": "Punch List",
            },
        },
    ]
    return combined_few_shots


# System Prompt for Root Cause Classification (ACC)
def generate_system_prompt_root_cause(root_cause_lookup):
    root_cause_list = "\n".join([f"- {cause}" for cause in root_cause_lookup])
    system_prompt_root_cause = f"""
You are an expert construction project analyst.

Task: Given a construction issue description, select the most appropriate **Root Cause** from the following list:

{root_cause_list}

Respond ONLY in JSON:
{{
    "Root Cause": "<Root Cause>"
}}
Do NOT include any explanation or commentary.
"""
    return system_prompt_root_cause


def generate_few_shots_root_cause():
    few_shots_root_cause = [
        {
            "input": "After a rushed schedule update, two trades were mistakenly booked for the same workspace.",
            "output": {"Root Cause": "Planning"},
        },
        {
            "input": "The imported steel beams arrived, but some dimensions don't align with the local building codes.",
            "output": {"Root Cause": "Code Compliance"},
        },
        {
            "input": "During a review, we noticed that the supplier's installation guide conflicts with the architectural drawings.",
            "output": {"Root Cause": "Documentation Conflict"},
        },
        {
            "input": "An inexperienced apprentice was assigned critical electrical tasks, resulting in wiring errors.",
            "output": {"Root Cause": "Human - Lack of skill or training"},
        },
        {
            "input": "Post-storm, the protective netting collapsed due to faulty fasteners from the manufacturer.",
            "output": {"Root Cause": "Manufacturer Defect"},
        },
    ]
    return few_shots_root_cause


def _run(system_prompt: str, few_shots: list[dict], text: str) -> dict:
    spec = get_bedrock_config().claude_haiku

    messages: list[dict] = []
    for shot in few_shots:
        messages.append(
            {"role": "user", "content": [{"type": "text", "text": str(shot["input"])}]}
        )
        messages.append(
            {
                "role": "assistant",
                "content": [{"type": "text", "text": json.dumps(shot["output"])}],
            }
        )
    messages.append({"role": "user", "content": [{"type": "text", "text": text}]})

    result = invoke_model(
        spec.model_id,
        {
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 2048,
            "temperature": 0.0,
            "system": system_prompt,
            "messages": messages,
        },
        region_name=spec.region,
    )
    output = anthropic_response_text(result)
    match = re.search(r"(\{.*?\})", output, re.DOTALL)
    return json.loads(match.group(1)) if match else {}


def classify_issue(transcript, issue_mapping, root_cause_lookup):
    system_prompt_issue_type = generate_issue_type_prompt(issue_mapping)
    system_prompt_info = generate_system_prompt_info()
    system_prompt_root_cause = generate_system_prompt_root_cause(root_cause_lookup)
    few_shots_info = generate_few_shots_info()
    few_shots_issue_type = generate_few_shots_issue_type()
    few_shots_root_cause = generate_few_shots_root_cause()

    # Info Extraction
    info_result = _run(system_prompt_info, few_shots_info, transcript)

    if not info_result.get("location"):
        loc_match = re.search(
            r'"?location"?\s*:\s*"([^"]*)"', str(info_result), re.IGNORECASE
        )
        if loc_match:
            info_result["location"] = loc_match.group(1)
    if not info_result.get("names"):
        names_match = re.search(
            r'"?names"?\s*:\s*\[([^\]]*)\]', str(info_result), re.IGNORECASE
        )
        if names_match:
            names_str = names_match.group(1)
            names_list = re.findall(r'"([^"]+)"', names_str)
            info_result["names"] = names_list

    # Issue Type
    issue_result = _run(system_prompt_issue_type, few_shots_issue_type, transcript)

    if not issue_result.get("title"):
        title_match = re.search(
            r'"?title"?\s*:\s*"([^"]*)"', str(issue_result), re.IGNORECASE
        )
        if title_match:
            issue_result["title"] = title_match.group(1)
    if not issue_result.get("description"):
        desc_match = re.search(
            r'"?description"?\s*:\s*"([^"]*)"', str(issue_result), re.IGNORECASE
        )
        if desc_match:
            issue_result["description"] = desc_match.group(1)

    issue_type = issue_result.get("issue type", "")
    if not issue_type:
        type_match = re.search(
            r'"?(issue type)"?\s*:\s*"([^"]*)"', str(issue_result), re.IGNORECASE
        )
        if type_match:
            issue_type = type_match.group(2)
    subtype = issue_result.get("subtype", "")
    if not subtype:
        subtype_match = re.search(
            r'"?(subtype)"?\s*:\s*"([^"]*)"', str(issue_result), re.IGNORECASE
        )
        if subtype_match:
            subtype = subtype_match.group(2)

    issue_type_id = issue_mapping.get(issue_type, {}).get("id")
    subtype_id = issue_mapping.get(issue_type, {}).get("subtypes", {}).get(subtype)

    # Root Cause
    rc_result = _run(system_prompt_root_cause, few_shots_root_cause, transcript)
    root_cause = rc_result.get("Root Cause", "")
    if not root_cause:
        rc_match = re.search(
            r'"?(Root Cause)"?\s*:\s*"([^"]*)"', str(rc_result), re.IGNORECASE
        )
        if rc_match:
            root_cause = rc_match.group(2)

    root_info = root_cause_lookup.get(root_cause)
    category_id = root_info.get("category_id") if root_info else None
    root_cause_id = root_info.get("root_cause_id") if root_info else None

    # Enlaye Risk
    enlaye_result = _run(system_prompt_enlaye, [], transcript)
    potential_risk = enlaye_result.get("Potential Risk")
    if not potential_risk:
        risk_match = re.search(
            r'"?(Potential Risk)"?\s*:\s*"([^"]*)"', str(enlaye_result), re.IGNORECASE
        )
        if risk_match:
            potential_risk = risk_match.group(2)

    enlaye_class = next(
        (
            item["Enlaye Risk Classification"]
            for item in ENLAYE_RISKS
            if item["Potential Risk"] == potential_risk
        ),
        "Unknown",
    )

    # Due Date Extraction

    parsed_due = None
    due_result = extract_due_date(transcript)
    if due_result:
        try:
            default_time = datetime.now().replace(hour=14, minute=0)
            tz = pytz.timezone("US/Eastern")
            recording_datetime = tz.localize(default_time)
            parsed_due = extract_due_datetime(due_result, recording_datetime)
        except Exception as e:
            logger.warning(f"Error parsing due date: {e}")

    return TranscriptExtractionOutput(
        title=issue_result.get("title"),
        description=issue_result.get("description"),
        matched_potential_risk=potential_risk,
        enlaye_risk_classification=enlaye_class,
        location_details=info_result.get("location"),
        names=info_result.get("names", []),
        due_date=parsed_due,
        acc=AccOutput(
            issue_type_id=issue_type_id,
            subtype_id=subtype_id,
            root_cause_category_id=category_id,
            root_cause_id=root_cause_id,
        ),
    )


class AccOutput(BaseModel):
    issue_type_id: str | None
    subtype_id: str | None
    root_cause_category_id: str | None
    root_cause_id: str | None


class TranscriptExtractionOutput(BaseModel):
    title: str | None
    description: str | None
    matched_potential_risk: str | None
    enlaye_risk_classification: str
    location_details: str | None
    names: list[str]
    due_date: str | None
    acc: AccOutput


class Acc(BaseModel):
    issue_type_id: str
    subtype_id: str
    root_cause_category_id: str
    root_cause_id: str


class AccInputs(BaseModel):
    issueTypes: list[IssueType]
    rootCauseCategories: list[RootCauseCategory]


class TranscriptExtractionInput(BaseModel):
    userVoiceTranscript: str
    userNotes: str
    accInputs: AccInputs | None = None
    procoreInputs: dict | None = None
    metrics: Metrics


FALLBACK_INPUTS = {
    "issueTypes": [
        {
            "id": "general",
            "title": "General",
            "subtypes": [{"id": "general", "title": "General"}],
        },
    ],
    "rootCauseCategories": [
        {
            "id": "general",
            "title": "General",
            "rootCauses": [{"id": "general", "title": "General"}],
        },
    ],
}


def _issue_types_for_extraction(input: TranscriptExtractionInput) -> list[IssueType]:
    if input.accInputs and input.accInputs.issueTypes:
        return input.accInputs.issueTypes

    return [IssueType.model_validate(x) for x in FALLBACK_INPUTS["issueTypes"]]


def _root_cause_categories_for_extraction(
    input: TranscriptExtractionInput,
) -> list[RootCauseCategory]:
    if input.accInputs and input.accInputs.rootCauseCategories:
        return input.accInputs.rootCauseCategories

    return [
        RootCauseCategory.model_validate(x)
        for x in FALLBACK_INPUTS["rootCauseCategories"]
    ]


def process_transcript(body: TranscriptExtractionInput) -> TranscriptExtractionOutput:
    full_transcript = f"{body.userVoiceTranscript}\n\n{body.userNotes}".strip()

    if not full_transcript:
        raise ValueError("Missing 'transcript' and 'userNotes' in request body")

    issue_mapping = format_issue_types(_issue_types_for_extraction(body))
    root_cause_mapping = format_root_cause_mapping(
        _root_cause_categories_for_extraction(body)
    )

    root_cause_lookup = {
        rc: {"category": cat, "category_id": data["id"], "root_cause_id": rc_id}
        for cat, data in root_cause_mapping.items()
        for rc, rc_id in data["root_causes"].items()
    }

    issue = classify_issue(full_transcript, issue_mapping, root_cause_lookup)

    if not body.accInputs:
        issue.acc = AccOutput(
            issue_type_id=None,
            subtype_id=None,
            root_cause_category_id=None,
            root_cause_id=None,
        )

    return issue
