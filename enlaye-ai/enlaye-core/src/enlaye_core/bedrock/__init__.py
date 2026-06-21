"""Bedrock models: ``BEDROCK_*`` from IaC; optional ``AWS_PROFILE`` for local dev (IAM role in AWS)."""

from __future__ import annotations

from typing import Any, NamedTuple

import boto3

from enlaye_core.lib.config import BedrockSettings

__all__ = [
    "BedrockConfig",
    "ModelSpec",
    "bedrock_config",
    "bedrock_runtime_client",
    "get_bedrock_config",
]


class ModelSpec(NamedTuple):
    model_id: str
    region: str | None = None


class BedrockConfig(NamedTuple):
    claude_sonnet: ModelSpec
    claude_haiku: ModelSpec
    vision_language_model: ModelSpec
    cohere_embed: ModelSpec
    cohere_rerank: ModelSpec


_env = BedrockSettings()  # type: ignore[call-arg]


def bedrock_runtime_client(region_name: str | None = None) -> Any:
    """Bedrock runtime client; omit ``region_name`` for global./eu./us. profiles (Bedrock routes)."""
    if _env.aws_profile:
        session = boto3.Session(profile_name=_env.aws_profile)
    else:
        session = boto3.Session()
    if region_name:
        return session.client("bedrock-runtime", region_name=region_name)
    return session.client("bedrock-runtime")


bedrock_config = BedrockConfig(
    claude_sonnet=ModelSpec(_env.bedrock_sonnet_model_id),
    claude_haiku=ModelSpec(_env.bedrock_haiku_model_id),
    vision_language_model=ModelSpec(_env.bedrock_vlm_model_id),
    cohere_embed=ModelSpec(_env.bedrock_cohere_embed_model_id),
    cohere_rerank=ModelSpec(
        _env.bedrock_cohere_rerank_model_id,
        _env.bedrock_cohere_rerank_region,
    ),
)


def get_bedrock_config() -> BedrockConfig:
    return bedrock_config
