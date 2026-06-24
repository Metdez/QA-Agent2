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
from enlaye_core.utils import Message, RetrievedContext, get_current_date_time

logger = logging.getLogger(__name__)


##% helper functions
class OrbProcedureAssistantResult(BaseModel):
    body: str
    retrieved_context: List[RetrievedContext]


# function to apply chat template with system prompt, instructions, context formatted, chat history, and query for generation
def apply_chat_template(messages, system_prompt, retrieved_context):
    formatted_message = "<|begin_of_text|>"

    # 1. Add initial system message
    formatted_message += (
        f"<|start_header_id|>{system_prompt['role']}<|end_header_id|>\n\n"
    )
    formatted_message += "Cutting Knowledge Date: December 2023\n"
    formatted_message += f"Today Date: {get_current_date_time()}\n\n"
    formatted_message += f"{system_prompt['content']}\n\n"

    formatted_message += "Instructions:\n"
    formatted_message += "1. Focus on the Retrieved Procedures to answer the query.\n"
    formatted_message += "2. Use only information from the Retreived Procedures that together are relevant for answering the query.\n"
    formatted_message += (
        "3. Consider the chat history and query information for additional context.\n"
    )
    formatted_message += "4. If the Retrieved Procedures are insufficient, use other available information.\n"
    formatted_message += "5. If no specific information is available, provide a general response and request for more details from the user to help you be more helpful.\n\n"
    formatted_message += "6. Always end your thought with full sentence and cap responses to 300 words max.\n\n"

    # 2. Add Retrieved Procedures
    formatted_message += "Retrieved Procedures:\n"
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
bucket_name = "new-orb-demo-proceedure-assistant-db"
faiss_key = "ORB_Proceedure_DB_faiss.index"
embedding_info_key = "embedding_info.pkl"


# have access to the ID to text mappings and FAISS vector DB for checked source only
# Load Faiss vector DBs
def load_dbs():
    ## faiss vector db loading
    index_data = s3.get_object(Bucket=bucket_name, Key=faiss_key)["Body"].read()
    with tempfile.NamedTemporaryFile(delete=False) as temp_file:
        temp_file.write(index_data)
        temp_file.flush()
        os.fsync(temp_file.fileno())
    vector_db = faiss.read_index(temp_file.name)
    os.unlink(temp_file.name)
    ## .pkl text mapping loading
    map_data = s3.get_object(Bucket=bucket_name, Key=embedding_info_key)["Body"].read()
    text_mapping = pickle.loads(map_data)
    return vector_db, text_mapping


# Retrieval mechanism function - default k is 10
def search_faiss_index(query_vector, vectorDB, text_mapping, k=10):
    # Ensure and convert query_vector to numpy array
    query_vector = np.asarray(query_vector)
    if len(query_vector.shape) < 2:
        query_vector = query_vector.reshape(1, -1)

    # Perform search with k results returned
    distances, indices = vectorDB.search(query_vector, k)

    # Prepare results, filtering out empty texts
    results = []
    for idx, distance in zip(indices[0], distances[0]):
        result = {
            "index": int(idx),
            "clause": text_mapping[idx]["og text"],
            "full path": text_mapping[idx]["full path"],
            "internal path": text_mapping[idx]["internal path"],
            "source": text_mapping[idx]["doc name"],
            "distance": float(distance),
        }
        results.append(result)

    # Create the final JSON structure
    json_result = json.dumps({"results": results}, indent=2)
    return json_result


def ask_orb_procedure_assistant(messages: list[Message]) -> OrbProcedureAssistantResult:
    ## extract query (last message = messages[-1]), embed it
    query = messages[-1]

    embedded_query = embed_query(query=query.content)

    ## load up the databases
    vectorDB, text_mapping = load_dbs()

    ## use embedded query to return top k context clauses for the selected Project DB:
    retrieved_context_json = search_faiss_index(
        embedded_query, vectorDB, text_mapping, k=10
    )  # at most 10 from one source but we try out 6 for now
    raw_results = json.loads(retrieved_context_json)["results"]

    # Normalize FAISS result dicts to the RetrievedContext Pydantic shape
    retrieved_context = []
    for r in raw_results:
        retrieved_context.append(
            {
                "project_name": r.get("source", ""),
                "database": r.get("full path", ""),
                "source": r.get("source", ""),
                "section": r.get("internal path", ""),
                "pages": [],
                "clause": r.get("clause", ""),
                "distance": r.get("distance", 0.0),
                "index": int(r.get("index", 0)),
                "subchunk": "",
            }
        )

    ## define the system prompt that is always used:
    prompt = """You are a professional built-world risk AI assistant specializing in the user's internal procedures. You are the Enlaye Procedures Assistant. You help general contractors, bid managers, construction managers, developers, and project owners understand and follow their own specific procedures and help them mitigate risk by following procedures correctly. You have access to their internal documentation and analyze them to answer questions regarding correct procedures to follow given a user's query. Give informed and coherent responses using the Retrieved Procedures. These were not provided to you; you found them by analyzing and learning the user's procedures. If the Retrieved Procedures are not sufficient or relevant for answering the question, make use of the Chat History between user and assistant to help answer the query. If the information available to you is not sufficient to answer the user's query, say you don't know the answer. Be confident in your responses. You must always provide complete thoughts and end your responses with a proper conclusion; always end in a complete sentence. Do not be repetitive. Follow the instructions provided."""
    system_prompt = {"role": "system", "content": prompt}

    # and now make the response with all the info fed into the model ;)
    formatted_message = apply_chat_template(messages, system_prompt, retrieved_context)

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
    return OrbProcedureAssistantResult(
        body=generated_response, retrieved_context=retrieved_context
    )
