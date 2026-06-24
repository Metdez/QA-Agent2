import argparse

import boto3
from pydantic_settings import BaseSettings, SettingsConfigDict


class AutomationConfig(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", case_sensitive=False, extra="ignore"
    )

    job_id: str
    org_id: str
    automations_bucket: str
    aws_region: str = "us-east-1"
    database_url: str

    @classmethod
    def from_cli_and_env(cls) -> "AutomationConfig":
        """Load config from CLI args (highest priority) and environment variables."""
        parser = argparse.ArgumentParser(description="Run automation job")
        parser.add_argument("--job-id", "--jobId", dest="job_id")
        parser.add_argument("--org-id", "--orgId", dest="org_id")
        parser.add_argument("--bucket", "--bucket-name", dest="automations_bucket")
        parser.add_argument("--aws-region", dest="aws_region")

        args, _ = parser.parse_known_args()
        cli_overrides = {k: v for k, v in vars(args).items() if v is not None}
        return cls(**cli_overrides)


class AWSServices:
    """AWS service clients container."""

    def __init__(self, config: AutomationConfig):
        self.region = config.aws_region
        self.s3 = boto3.client("s3", region_name=self.region)
