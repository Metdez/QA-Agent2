import json
import logging
import re

from enlaye_core.bedrock import get_bedrock_config
from enlaye_core.llm.invoke_model import anthropic_response_text, invoke_model

# System prompt for extracting due date mentions
system_prompt_due_date = """
You are a helpful assistant. You will be provided with a user's freeform construction issue description.

### Your Task:
Extract any mention of a due date or deadline from the text (e.g., "in 3 days", "tomorrow", "next week", "by Friday").
If no such information exists, return an empty string.

### Response Format:
Respond ONLY with this JSON format:
{
    "due_date": "<due date phrase or empty string>"
}

Do NOT add extra commentary or explanations.
"""

# Few-shot examples
few_shots_due_date = [
    {
        "input": "The report needs to be submitted in 3 days.",
        "output": {"due_date": "in 3 days"},
    },
    {"input": "Please finish this by tomorrow.", "output": {"due_date": "tomorrow"}},
    {
        "input": "We're seeing inconsistent readings from the environmental sensors near the excavation area.",
        "output": {"due_date": ""},
    },
    {
        "input": "We should complete this next week.",
        "output": {"due_date": "next week"},
    },
    {
        "input": "The final walkthrough is scheduled for August 1st.",
        "output": {"due_date": "August 1st"},
    },
]

logger = logging.getLogger()
logger.setLevel(logging.INFO)


def extract_due_date(text: str) -> str | None:
    logger.info(f"Extracting due date for: {text}")
    spec = get_bedrock_config().claude_haiku

    messages: list[dict] = []
    for shot in few_shots_due_date:
        messages.append({"role": "user", "content": [{"type": "text", "text": str(shot["input"])}]})
        messages.append({"role": "assistant", "content": [{"type": "text", "text": json.dumps(shot["output"])}]})
    messages.append({"role": "user", "content": [{"type": "text", "text": text}]})

    result = invoke_model(
        spec.model_id,
        {
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 512,
            "temperature": 0.0,
            "system": system_prompt_due_date,
            "messages": messages,
        },
        region_name=spec.region,
    )
    output = anthropic_response_text(result)
    match = re.search(r"(\{.*?\})", output, re.DOTALL)
    parsed = json.loads(match.group(1)) if match else {"due_date": ""}
    return parsed.get("due_date")
