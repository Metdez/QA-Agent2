import logging
import uuid
from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

metrics_filter: ContextVar["MetricsFilter | None"] = ContextVar(
    "metrics_filter", default=None
)


logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class MetricsFilter:
    org_name: str | None = None
    feature: str | None = None
    trace_id: str | None = None
    capture: bool = True


@contextmanager
def job_metrics(
    *,
    org_name: str | None,
    feature: str,
    capture: bool = True,
) -> Generator[None]:
    token = metrics_filter.set(
        MetricsFilter(
            org_name=org_name,
            feature=feature,
            trace_id=str(uuid.uuid4()),
            capture=capture,
        )
    )
    try:
        yield
    finally:
        metrics_filter.reset(token)


class PostHogSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    posthog_key: str | None = Field(default=None, validation_alias="POSTHOG_KEY")
    posthog_host: str | None = Field(default=None, validation_alias="POSTHOG_HOST")


@lru_cache
def _settings() -> PostHogSettings:
    return PostHogSettings()


@lru_cache
def _get_client():
    settings = _settings()
    if not settings.posthog_key:
        return None

    from posthog import Posthog

    return Posthog(settings.posthog_key, host=settings.posthog_host)


def capture_llm_invocation(
    *,
    model_id: str,
    input_tokens: int,
    output_tokens: int,
    latency_ms: int,
    aws_region: str,
    stream: bool = False,
) -> None:
    client = _get_client()
    if client is None:
        return

    m = metrics_filter.get()
    if m and not m.capture:
        return

    logger.info("Capturing LLM invocation")

    org_name = m.org_name if m else None

    properties: dict[str, object] = {
        "$ai_trace_id": (m.trace_id if m else None) or str(uuid.uuid4()),
        "$ai_model": model_id,
        "$ai_input_tokens": input_tokens,
        "$ai_output_tokens": output_tokens,
        "$ai_latency": latency_ms / 1000,
        "$ai_stream": stream,
        "$ai_span_name": m.feature if m else None,
        "org": org_name,
        "aws_region": aws_region,
    }
    client.capture(
        distinct_id=org_name or "__unknown__",
        event="$ai_generation",
        properties=properties,
    )
