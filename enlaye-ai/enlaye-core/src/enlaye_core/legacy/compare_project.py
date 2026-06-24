import logging
from typing import List

from fastapi import HTTPException  # pyrefly: ignore[missing-import]
from pydantic import BaseModel

from enlaye_core.bedrock import get_bedrock_config
from enlaye_core.llm.invoke_model import anthropic_response_text, invoke_model
from enlaye_core.utils import Message, get_current_date_time

logger = logging.getLogger(__name__)


# %% Helper functions
class RetrievedContextItem(BaseModel):
    project_name: str
    database: str
    source: str
    section: str
    pages: List[int]
    clause: str
    distance: float
    index: int
    subchunk: str


class CompareProjectResult(BaseModel):
    body: str
    retrieved_context: List[RetrievedContextItem]


# Organize contexts by project
def organize_contexts_by_project(project_names, retrieved_contexts):
    """Organize retrieved contexts by project name."""
    project_contexts = {project: [] for project in project_names}

    for context in retrieved_contexts:
        project = context.get("project_name")
        if project in project_names:
            project_contexts[project].append(context)

    return project_contexts


# Apply chat template
def apply_chat_template(messages, system_prompt, project_contexts, project_names):
    formatted_message = "<|begin_of_text|>"

    # 1. Add initial system message
    formatted_message += (
        f"<|start_header_id|>{system_prompt['role']}<|end_header_id|>\n\n"
    )
    formatted_message += "Cutting Knowledge Date: December 2023\n"
    formatted_message += f"Today Date: {get_current_date_time()}\n\n"
    formatted_message += f"{system_prompt['content']}\n\n"

    formatted_message += "Instructions:\n"
    formatted_message += (
        "1. For each project, analyze the Retrieved Project Info to answer the query.\n"
    )
    formatted_message += "2. Use only information from the Retrieved Project Info that is relevant for answering the query.\n"
    formatted_message += "3. Consider the previous conversations and query information for additional context.\n"
    formatted_message += "4. If the Retrieved Project Info is insufficient, use other available information only if directly relevant.\n"
    formatted_message += "5. If no specific information is available for a project, indicate this clearly.\n"
    formatted_message += (
        "6. IMPORTANT: Your response must follow this exact structure:\n"
    )
    formatted_message += "   Part 1 - PROJECT ANALYSIS:\n"
    formatted_message += f"   - Analysis for {project_names[0]}\n"
    formatted_message += f"   - Analysis for {project_names[1]}\n\n"
    formatted_message += "   Part 2 - COMPARATIVE ANALYSIS:\n"
    formatted_message += "   - Key Similarities\n"
    formatted_message += "   - Key Differences\n"
    formatted_message += "   - Risk Implications\n"

    # 2. Add Retrieved Project Info for each project
    for project_name, contexts in project_contexts.items():
        formatted_message += f"Retrieved Project Info for {project_name}:\n"
        for info in contexts:
            section = info.get("section", "None")
            clause = info.get("clause", "")
            formatted_message = formatted_message + section + "\n" + clause + "\n\n"
        formatted_message += "\n"

    # 3. Add chat history (last two rounds of conversation)
    formatted_message += "Previous Conversations:\n"
    history = messages[:-1]  # Exclude the current query
    user_messages = [msg for msg in reversed(history) if msg["role"] == "user"][
        :5
    ]  # last five user messages
    assistant_messages = [
        msg for msg in reversed(history) if msg["role"] == "assistant"
    ][:5]  # last five assistant messages
    # Combine and sort these messages to maintain conversation order
    conversation = sorted(
        user_messages + assistant_messages, key=lambda x: history.index(x)
    )
    # Add chat history to formatted message
    for message in conversation:
        formatted_message += f"<|start_header_id|>{message['role']}<|end_header_id|>\n"
        formatted_message += f"{message['content']}<|eot_id|>\n"

    # # 3. Add chat history and summary logic (if any exists)
    # if len(messages) > 1:  # More than just the current query
    #     formatted_message += "Chat History:\n"
    #     # Find summary message if it exists
    #     summary_msg = next((msg for msg in messages if msg['role'] == 'system' and 'Previous conversation summary' in msg['content']), None)

    #     if summary_msg:
    #         # Add the summary first
    #         formatted_message += "Previous Conversation Summary:\n"
    #         formatted_message += f"{summary_msg['content']}\n\n"

    #         # Get index of summary message
    #         summary_index = messages.index(summary_msg)

    #         # Add all messages that came after the summary in chronological order
    #         # Exclude the current query which should be last
    #         for message in messages[summary_index + 1:-1]:
    #             formatted_message += f"<|start_header_id|>{message['role']}<|end_header_id|>\n"
    #             formatted_message += f"{message['content']}<|eot_id|>\n"
    #     else:
    #         # No summary exists, add all messages except current query
    #         for message in messages[:-1]:
    #             formatted_message += f"<|start_header_id|>{message['role']}<|end_header_id|>\n"
    #             formatted_message += f"{message['content']}<|eot_id|>\n"
    # else:
    #     # First interaction - no history to add
    #     formatted_message += "Chat History: This is the start of our conversation.\n\n"

    # 4. Add current query
    current_query = messages[-1]
    formatted_message += (
        f"<|start_header_id|>{current_query['role']}<|end_header_id|>\n"
    )
    formatted_message += f"{current_query['content']}<|eot_id|>\n"

    # 5. Add final assistant header
    formatted_message += "<|start_header_id|>assistant<|end_header_id|>\n\n"

    return formatted_message


def compare_project(
    projects: List[str],
    messages: List[Message],
    retrieved_context: List[RetrievedContextItem],
) -> CompareProjectResult:
    # Validate inputs
    if not messages:
        raise HTTPException(
            status_code=400, detail="Please provide at least one message."
        )
    if not projects:
        raise HTTPException(
            status_code=400, detail="Please provide project information."
        )
    if len(projects) < 2:
        raise HTTPException(
            status_code=400,
            detail="Please provide at least two projects for comparison.",
        )

    # Organize contexts by project
    project_contexts = organize_contexts_by_project(projects, retrieved_context)

    # Define system prompt for multiple project comparison
    system_content = f"""You are a professional built-world risk AI assistant called the Enlaye Risk Assistant whose goal is to help understand and compare project requirements, risks, and technical specifications across multiple projects. You help general contractors, bid managers, and construction managers understand project information and help them find and mitigate risks across different projects. You have access to documentation from multiple projects: {", ".join(projects)}.

Your responses must ALWAYS follow this structure:
1. PROJECT ANALYSIS
   - {projects[0]}: [Detailed analysis of first project's approach]
   - {projects[1]}: [Detailed analysis of second project's approach]

2. COMPARATIVE ANALYSIS
   - Key Similarities: [List the main similarities in how both projects handle the topic]
   - Key Differences: [List the main differences in approach between projects]
   - Risk Implications: [Analyze the risk implications of these differences]

Remember to:
- Be specific and cite relevant sections/clauses
- Focus on meaningful comparisons
- Highlight practical implications
- Note when information is missing or unclear."""

    system_prompt = {"role": "system", "content": system_content}

    # Format the message and generate response
    formatted_message = apply_chat_template(
        messages, system_prompt, project_contexts, projects
    )
    spec = get_bedrock_config().claude_haiku
    result = invoke_model(
        spec.model_id,
        {
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 2048,
            "temperature": 0.2,
            "messages": [{"role": "user", "content": [{"type": "text", "text": formatted_message}]}],
        },
        region_name=spec.region,
    )
    generated_response = anthropic_response_text(result)

    return CompareProjectResult(
        body=generated_response, retrieved_context=retrieved_context
    )
