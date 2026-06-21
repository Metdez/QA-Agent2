import json
import logging

from enlaye_core.bedrock import bedrock_runtime_client, get_bedrock_config

logger = logging.getLogger(__name__)


# %% Embedding function
# This is the embedding function for the semantic search
def embed_query(query: str, model: str | None = None) -> list[float]:
    if len(query) > 8000:
        logger.warning("Query is too long, truncating to 8000 characters")
        query = query[0:8000]

    spec = get_bedrock_config().cohere_embed
    model_id = model or spec.model_id

    runtime = bedrock_runtime_client(spec.region)

    payload = {
        "texts": [query],
        "input_type": "search_query",
        "truncate": "NONE",
        "embedding_types": ["float"],
    }

    response = runtime.invoke_model(
        body=json.dumps(payload),
        modelId=model_id,
        accept="application/json",
        contentType="application/json",
    )
    response_body = json.loads(response["body"].read())
    embedded_query = response_body.get("embeddings", [])

    return embedded_query.get("float")[0]
