"""Application configuration management using Pydantic Settings."""

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_ALLOWED_AWS_PROFILES = frozenset({"prd-us", "prd-eu", "prd-ca", "ppd"})


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )

    database_url: str
    document_bucket: str


# Global settings instance
settings = Settings()  # type: ignore[call-arg]


class BedrockSettings(BaseSettings):
    """Bedrock model IDs from IaC; cross-region profiles route via Bedrock; rerank region only."""

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )

    aws_profile: str | None = Field(
        default=None,
        validation_alias="AWS_PROFILE",
        description="Optional named profile for local dev; omit in Lambda/Batch to use IAM role.",
    )
    aws_region: str | None = Field(
        default=None,
        validation_alias=AliasChoices("AWS_REGION", "AWS_DEFAULT_REGION"),
        description="Optional boto3 session default when no per-model region is set.",
    )

    bedrock_sonnet_model_id: str = Field(
        validation_alias="BEDROCK_SONNET_MODEL_ID", min_length=1
    )
    bedrock_haiku_model_id: str = Field(
        validation_alias="BEDROCK_HAIKU_MODEL_ID", min_length=1
    )
    bedrock_vlm_model_id: str = Field(
        validation_alias="BEDROCK_VLM_MODEL_ID", min_length=1
    )
    bedrock_cohere_embed_model_id: str = Field(
        validation_alias="BEDROCK_COHERE_EMBED_MODEL_ID", min_length=1
    )
    bedrock_cohere_rerank_model_id: str = Field(
        validation_alias="BEDROCK_COHERE_RERANK_MODEL_ID", min_length=1
    )
    bedrock_cohere_rerank_region: str = Field(
        validation_alias="BEDROCK_COHERE_RERANK_REGION",
        description="In-region cohere.rerank only (no global./eu. profile).",
        min_length=1,
    )

    @field_validator("aws_profile", mode="before")
    @classmethod
    def validate_aws_profile(cls, v: object) -> str | None:
        if v is None or v == "":
            return None

        if not isinstance(v, str):
            return str(v).strip() or None
        profile = v.strip()

        if not profile:
            return None

        if profile not in _ALLOWED_AWS_PROFILES:
            raise ValueError(
                f"Unknown AWS_PROFILE={profile!r}; expected one of {sorted(_ALLOWED_AWS_PROFILES)}"
            )

        return profile
