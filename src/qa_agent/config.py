from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# Project-root .env (two parents up from this file: qa_agent -> src -> project-root)
_ENV = Path(__file__).resolve().parents[2] / ".env"
_PROJECT = Path(__file__).resolve().parents[2]  # qa-agent/


class Settings(BaseSettings):
    """Runtime config, loaded from the workspace-root .env and QA_* env vars.

    `populate_by_name=True` lets tests construct Settings(headless=True, ...) by
    field name while env vars populate via their external aliases.
    """

    model_config = SettingsConfigDict(
        env_file=str(_ENV), extra="ignore", populate_by_name=True
    )

    openrouter_key: str = Field(default="", validation_alias="OPENROUTER")
    model: str = Field(default="openai/gpt-5.5", validation_alias="QA_MODEL")  # swappable
    headless: bool = Field(default=False, validation_alias="QA_HEADLESS")
    max_tokens: int = Field(default=16000, validation_alias="QA_MAX_TOKENS")  # per-call output cap
    imap_host: str = Field(default="outlook.office365.com", validation_alias="QA_IMAP_HOST")
    imap_port: int = Field(default=993, validation_alias="QA_IMAP_PORT")
    # Webmail sign-in page used to read 2FA codes in-browser when IMAP is disabled.
    webmail_url: str = Field(
        default="https://outlook.office.com/mail/", validation_alias="QA_WEBMAIL_URL"
    )

    # Console logging verbosity for the deterministic login/2FA flow (DEBUG|INFO|WARNING).
    log_level: str = Field(default="INFO", validation_alias="QA_LOG_LEVEL")
    # LangSmith tracing (optional): drop LANGSMITH_API_KEY in .env to auto-trace every run.
    langsmith_api_key: str = Field(default="", validation_alias="LANGSMITH_API_KEY")
    langsmith_project: str = Field(default="qa-agent", validation_alias="LANGSMITH_PROJECT")
    langsmith_endpoint: str = Field(default="", validation_alias="LANGSMITH_ENDPOINT")

    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    artifacts_dir: Path = _PROJECT / ".runs"
    # Persistent operator-authored product knowledge, injected into every run's first message.
    context_file: Path = Field(
        default=_PROJECT / "data" / "master_context.md",
        validation_alias="QA_CONTEXT_FILE",
    )
    allow_destructive: bool = False
    allow_outbound: bool = False

    supabase_url: str = Field(default="", validation_alias="SUPABASE_URL")
    supabase_service_role_key: str = Field(default="", validation_alias="SUPABASE_SERVICE_ROLE_KEY")
    supabase_anon_key: str = Field(default="", validation_alias="SUPABASE_ANON_KEY")
    supabase_jwt_secret: str = Field(default="", validation_alias="SUPABASE_JWT_SECRET")
    demo_run_limit: int = Field(default=3, validation_alias="QA_DEMO_RUN_LIMIT")
    demo_run_window_s: float = Field(default=3600.0, validation_alias="QA_DEMO_RUN_WINDOW_S")
    supabase_bucket: str = Field(default="qa-artifacts", validation_alias="QA_SUPABASE_BUCKET")
    max_concurrent_runs: int = Field(default=2, validation_alias="QA_MAX_CONCURRENT_RUNS")

    use_steel: bool = Field(default=False, validation_alias="QA_USE_STEEL")
    steel_api_key: str = Field(default="", validation_alias="STEEL_API")
    steel_api_base: str = Field(default="", validation_alias="STEEL_API_BASE")
    steel_connect_timeout_s: float = Field(default=10.0, validation_alias="STEEL_CONNECT_TIMEOUT_S")

    # Record the run (post-login) as an embedded webm in the report. Best-effort; off => no video.
    record_video: bool = Field(default=True, validation_alias="QA_RECORD_VIDEO")

    # Human-in-the-loop steering: pause the run for human approval at risky actions.
    enable_steering: bool = Field(default=True, validation_alias="QA_ENABLE_STEERING")
    # Seconds to wait for a human decision before applying the fail-safe default (reject + continue).
    steer_pause_ttl: float = Field(default=120.0, validation_alias="QA_STEER_PAUSE_TTL")

    @property
    def use_supabase(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)


@lru_cache
def get_settings() -> Settings:
    """Process-lifetime singleton; avoids re-reading .env on every request."""
    return Settings()
