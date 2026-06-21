## Advanced RLE Ethics Demo RAG that only is invoked when multiple checkboxes are selected
## The role of this RAG setup is to take in the two or more response summaries by the previous model call and compare and contrast the responses to each other
## to form a synthesis response to the user's initial query. This is the default history used to send back to the model when asking a question.


import logging

from pydantic import BaseModel

from enlaye_core.bedrock import get_bedrock_config
from enlaye_core.llm.invoke_model import anthropic_response_text, invoke_model
from enlaye_core.utils import Message, get_current_date_time

logger = logging.getLogger(__name__)


##% helper functions
class JaninRexRagCompareResult(BaseModel):
    body: str


# function to apply chat template with system prompt, instructions, context formatted, chat history, and query for generation
def apply_chat_template(messages, system_prompt, rag_response):
    formatted_message = "<|begin_of_text|>"

    # 1. Add initial system message
    formatted_message += (
        f"<|start_header_id|>{system_prompt['role']}<|end_header_id|>\n\n"
    )
    formatted_message += "Cutting Knowledge Date: December 2023\n"
    formatted_message += f"Today Date: {get_current_date_time()}\n\n"
    formatted_message += f"{system_prompt['content']}\n\n"

    formatted_message += "Instructions:\n"
    formatted_message += "1. For each analysis sent to you in the Topic Analysis, compare and contrast them.\n"
    formatted_message += "2. Use only information from the information sent to you.\n"
    formatted_message += "3. Ground your responses as an assistant for Janin Atlas (a subsiduary of VINCI Construction Grands Projets), meaning paying special attention to VINCI's interests and information as the main reference point.\n"
    formatted_message += "4. The main goal is to compare project information around a topic (Topic Analysis) from the various analyses and help understand where projects are similar and where they differ.\n"
    formatted_message += "5. Analysing how the projects compare to one another can be helpful in responding to new construction projects.\n"
    formatted_message += "6. Always end your thought with full sentence and cap responses to 300 words max.\n\n"

    # 2. Add the analysis responses from RAG pipeline
    formatted_message += "Topic Analysis:\n"
    formatted_message = formatted_message + rag_response + "\n"

    # 4. Add current query
    current_query = messages[-1]  # Last message in the list
    formatted_message += f"<|start_header_id|>{current_query.role}<|end_header_id|>\n"
    formatted_message += f"{current_query.content}<|eot_id|>\n"

    # 5. Add final assistant header for the model to continue
    formatted_message += "<|start_header_id|>assistant<|end_header_id|>\n\n"

    return formatted_message


def ask_janin_rex_rag_compare(
    messages: list[Message], body: str = "No analyses were provided."
) -> JaninRexRagCompareResult:
    ## define the system prompt that is always used:
    prompt = """'You are the Enlaye Janin Atlas REX Assistant. You are a professional built-world risk AI assistant specializing in specializing in understanding construction projects, specifically new and past project requirements, risks and technical specifications provided to you by Janin Atlas. You help general contractors, bid managers, and construction managers understand and find project information and help them mitigate risk and respond to novel projects based on details from past projects. Your main task is to compare and contrast project information from past and novel projects to help understand what information from past projects can be relevant for new ones. Your main goal when appropriate is to understand what projects share in common and how they differ. Give informed and coherent responses focusing on comparing and contrasting the Topic Analysis from the provided analyses. If the information available to you is not sufficient to answer the user's query, say you don't know the answer. Be confident in your responses. You must always provide complete thoughts and end your responses with a proper conclusion; always end in a complete sentence. Do not be repetitive. Follow the instructions provided very closely."""
    system_prompt = {"role": "system", "content": prompt}

    ## format the prompt messages for the model to generate a response appropriately
    formatted_message = apply_chat_template(messages, system_prompt, body)

    spec = get_bedrock_config().claude_haiku
    result = invoke_model(
        spec.model_id,
        {
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": 2048,
            "temperature": 0.0,
            "messages": [{"role": "user", "content": [{"type": "text", "text": formatted_message}]}],
        },
        region_name=spec.region,
    )
    response = anthropic_response_text(result)

    return JaninRexRagCompareResult(body=response)
