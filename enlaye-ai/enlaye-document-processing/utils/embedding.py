import json

from enlaye_core.bedrock import bedrock_runtime_client, get_bedrock_config


class CohereBedrockEmbedder:
    """Client for Cohere Embed on AWS Bedrock, partition-aware by default."""

    def __init__(
        self,
        region_name: str | None = None,
        model_id: str | None = None,
        batch_size: int = 64,
    ):
        spec = get_bedrock_config().cohere_embed
        self.bedrock_runtime = bedrock_runtime_client(region_name)
        self.model_id = model_id or spec.model_id
        self.batch_size = batch_size

    def _embed_batch(self, texts: list[str]) -> list[list[float]]:
        """Embed a single batch of texts (internal method)"""
        body = json.dumps(
            {
                "texts": texts,
                "input_type": "search_document",
                "truncate": "END",
                "embedding_types": ["float"],
            },
        )

        response = self.bedrock_runtime.invoke_model(modelId=self.model_id, body=body)

        response_body = json.loads(response["body"].read())
        return response_body["embeddings"]["float"]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        """Embed documents with automatic batching"""
        if len(texts) <= self.batch_size:
            return self._embed_batch(texts)

        embeddings = []
        for i in range(0, len(texts), self.batch_size):
            batch = texts[i : i + self.batch_size]
            batch_embeddings = self._embed_batch(batch)
            embeddings.extend(batch_embeddings)

        return embeddings
