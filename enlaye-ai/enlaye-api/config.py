"""Application configuration management using Pydantic Settings."""

from enum import Enum
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class AppEnv(str, Enum):
    DEVELOPMENT = "development"
    STAGING = "staging"
    PRODUCTION = "production"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )

    # Application settings
    app_env: AppEnv = AppEnv.PRODUCTION

    allow_origin: Optional[str] = None

    # Clerk authentication settings (REQUIRED)
    clerk_jwks_url: str


# Global settings instance
settings = Settings()  # type: ignore[call-arg]
