import logging
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings loaded from environment variables."""

    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    cache: bool = False
    version: str = "dev"
    aws_region: str
    document_bucket: str

    class Config:
        case_sensitive = False
        env_file = ".env"
        extra = "ignore"


# Global settings instance
settings = Settings()  # type: ignore[call-arg]


def setup_logging() -> None:
    root_logger = logging.getLogger()
    if root_logger.handlers:
        root_logger.handlers.clear()

    root_logger.setLevel(settings.log_level)

    handler = logging.StreamHandler()
    handler.setLevel(settings.log_level)
    formatter = logging.Formatter(
        fmt="[%(levelname)s] - %(name)s - %(message)s",
    )
    handler.setFormatter(formatter)
    root_logger.addHandler(handler)

    # Suppress noisy third-party loggers
    for lib in ["boto3", "botocore", "PIL", "faiss"]:
        logging.getLogger(lib).setLevel(logging.WARNING)


# Initialize logging on module import
# This happens before any other imports that use logging
setup_logging()
