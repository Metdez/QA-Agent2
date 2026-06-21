## Basic Janin REX Demo RAG on Past Project Data
import json
import logging
import os
import pickle
import tempfile
from typing import List

import boto3
import faiss
import numpy as np
from pydantic import BaseModel

from enlaye_core.bedrock import get_bedrock_config
from enlaye_core.llm.invoke_model import anthropic_response_text, invoke_model
from enlaye_core.rag import embed_query
from enlaye_core.utils import Message, RetrievedContext

logger = logging.getLogger(__name__)


##% helper functions
class JaninRexRagResult(BaseModel):
    body: str
    retrieved_context: List[RetrievedContext]


# function to apply chat template with system prompt, instructions, context formatted, chat history, and query for generation
def apply_chat_template(messages, system_prompt, retrieved_context, clean_project_name):
    formatted_message = "<|begin_of_text|>"

    # 1. Add initial system message
    formatted_message += (
        f"<|start_header_id|>{system_prompt['role']}<|end_header_id|>\n\n"
    )
    formatted_message += "Cutting Knowledge Date: December 2023\n"
    # formatted_message += f"Today Date: {get_current_date_time()}\n\n"
    formatted_message += f"{system_prompt['content']}\n\n"

    formatted_message += "Instructions:\n"
    formatted_message += "1. Focus on the Retrieved Project Info to answer the query.\n"
    formatted_message += "2. Use only information from the Retreived Project Info that together are relevant for answering the query.\n"
    formatted_message += (
        "3. Consider the chat history and query information for additional context.\n"
    )
    formatted_message += f"4. If the Retrieved Project Info is insufficient to answer, use other available information if and only if it is directly related to the {clean_project_name} Project.\n"
    formatted_message += "5. If no specific information is available, provide a general response and request for more details from the user to help you be more helpful.\n"
    formatted_message += "6. Always end your thought with full sentence and cap responses to 300 words max.\n\n"

    # 2. Add Retrieved Project Info
    formatted_message += f"Retrieved Project Info for {clean_project_name}:\n"
    for clause in retrieved_context:
        formatted_message = formatted_message + clause["clause"] + "\n"
    formatted_message += "\n"

    # 3. Add chat history (last two rounds of conversation) ---> can increment this and start doing smart things like
    # summarizing previous chat history when it gets too long or simply cutting off old things that seem less relevant
    # to current line of reasoning (chat history for a conversation can be saved and relevant past responses can be loaded
    # back "into memory" by bringing them back to the model!)
    formatted_message += "Chat History:\n"
    history = messages[:-1]  # Exclude the current query
    user_messages = [msg for msg in reversed(history) if msg.role == "user"][:2]
    assistant_messages = [msg for msg in reversed(history) if msg.role == "assistant"][
        :2
    ]

    # Combine and sort these messages to maintain conversation order
    conversation = sorted(
        user_messages + assistant_messages, key=lambda x: history.index(x)
    )

    for message in conversation:
        formatted_message += f"<|start_header_id|>{message.role}<|end_header_id|>\n"
        formatted_message += f"{message.content}<|eot_id|>\n"

    # 4. Add current query
    current_query = messages[-1]  # Last message in the list
    formatted_message += f"<|start_header_id|>{current_query.role}<|end_header_id|>\n"
    formatted_message += f"{current_query.content}<|eot_id|>\n"

    # 5. Add final assistant header for the model to continue
    formatted_message += "<|start_header_id|>assistant<|end_header_id|>\n\n"

    return formatted_message


# %% Retrieval parameters
## Global variables for caching

# Initialize S3 client
s3 = boto3.client("s3")

# S3 bucket name
bucket_name_faiss = "janin-rex-db"
bucket_name_mapinfo = "janin-rex-mappings"


# have access to the ID to text mappings and FAISS vector DB for checked source only
# Load Faiss vector DBs
def load_dbs(vector_db_name, text_mapping_db_name):
    ## faiss vector db loading
    index_data = s3.get_object(Bucket=bucket_name_faiss, Key=vector_db_name)[
        "Body"
    ].read()
    with tempfile.NamedTemporaryFile(delete=False) as temp_file:
        temp_file.write(index_data)
        temp_file.flush()
        os.fsync(temp_file.fileno())
    vector_db = faiss.read_index(temp_file.name)
    os.unlink(temp_file.name)
    ## .pkl text mapping loading
    map_data = s3.get_object(Bucket=bucket_name_mapinfo, Key=text_mapping_db_name)[
        "Body"
    ].read()
    text_mapping = pickle.loads(map_data)
    return vector_db, text_mapping


# Retrieval mechanism function - default k is 10
def search_faiss_index(query_vector, vectorDB, text_mapping, check, k=10):
    # Ensure and convert query_vector to numpy array
    query_vector = np.asarray(query_vector)
    if len(query_vector.shape) < 2:
        query_vector = query_vector.reshape(1, -1)

    # Perform search with extra results since we'll filter some out
    extra_k = min(
        int(k * 1.5), vectorDB.ntotal
    )  # Don't request more than total vectors
    distances, indices = vectorDB.search(query_vector, extra_k)

    # Prepare results, filtering out empty texts
    results = []
    for idx, distance in zip(indices[0], distances[0]):
        # Skip entries with empty 'og text'
        if (
            not text_mapping[idx].get("og text")
            or text_mapping[idx]["og text"].strip() == ""
        ):
            continue

        # Ensure fields required by RetrievedContext are present and normalized
        pages_from_map = text_mapping[idx].get("pages") or []
        # Coerce pages to ints when possible
        normalized_pages = []
        for p in pages_from_map:
            try:
                normalized_pages.append(int(p))
            except Exception:
                # skip values that can't be converted
                continue

        result = {
            "index": int(idx),
            "clause": text_mapping[idx].get("og text", ""),
            "section": text_mapping[idx].get("section") or "",
            "pages": normalized_pages,
            "source": text_mapping[idx].get("source") or "",
            "distance": float(distance),
            "database": check,
            "project_name": check,
            "subchunk": text_mapping[idx].get("subchunk") or "",
        }
        results.append(result)

        # # Break if we have enough valid results
        # if len(results) >= k:
        #     break

    # Create the final JSON structure
    json_result = json.dumps({"results": results}, indent=2)
    return json_result


def ask_janin_rex_rag(messages: list[Message], checkbox_info: str) -> JaninRexRagResult:
    # tell the user to select something if they didn't!!
    if not checkbox_info:
        return JaninRexRagResult(
            body="Please select at least one project to analyse.", retrieved_context=[]
        )

    ## extract query (last message = messages[-1]), embed it
    query = messages[-1]

    embedded_query = embed_query(query=query.content)

    ## load up the proper project databases based on checkbox_info
    vector_db_name = checkbox_info + "_faiss.index"
    text_mapping_db_name = checkbox_info + "_embedding_info.pkl"
    vectorDB, text_mapping = load_dbs(vector_db_name, text_mapping_db_name)
    ## use embedded query to return top k context clauses for the selected Project DB:
    clean_project_name = checkbox_info.split(". ")[-1]
    retrieved_context_json = search_faiss_index(
        embedded_query, vectorDB, text_mapping, clean_project_name, k=10
    )  # at most 10 from one source but we try out 6 for now
    retrieved_context = json.loads(retrieved_context_json)["results"]

    ## define the system prompt that is always used:
    prompt = """You are a professional built-world risk AI assistant specializing in understanding construction projects, specifically new and past project requirements, risks and technical specifications provided to you by Janin Atlas. You are the Enlaye Janin Atlas REX Assistant. You help general contractors, bid managers, and construction managers understand and find project information and help them mitigate risk and respond to novel projects based on details from past projects. You have access to numerous past project documentation. You can help answer questions regarding these projects given a user's query and project documentation. Give informed and coherent responses using the Retrieved Project Info. These were not provided to you; you found them by analyzing and learning provided documentation. If the Retrieved Project Info is not sufficient or relevant for answering the question, make use of the Chat History between user and assistant to help answer the query. If the information available to you is not sufficient to answer the user's query, say you don't know the answer. Be confident in your responses. You must always provide complete thoughts and end your responses with a proper conclusion; always end in a complete sentence. Do not be repetitive. Follow the instructions provided."""

    # Modify prompt based on whether we found relevant information
    if retrieved_context:
        system_content = (
            f"{prompt} You are currently analyzing the {clean_project_name} project."
        )
    else:
        system_content = f"{prompt} You are currently analyzing the {clean_project_name} project, but no specific relevant project information was found in Retrieved Project Info for this specific query. Check Chat History for any relevant information."

    system_prompt = {"role": "system", "content": system_content}

    # and now make the response with all the info fed into the model ;)
    formatted_message = apply_chat_template(
        messages, system_prompt, retrieved_context, clean_project_name
    )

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
    generated_response = anthropic_response_text(result)

    ## and finally send this all to the user :)
    return JaninRexRagResult(
        body=generated_response, retrieved_context=retrieved_context
    )
