import uuid
from collections.abc import AsyncIterator
from dataclasses import replace
from typing import Annotated

from auth import clerk_auth_guard
from enlaye_core.analytics.posthog import MetricsFilter, metrics_filter
from fastapi import Depends, Request
from fastapi_clerk_auth import HTTPAuthorizationCredentials
from pydantic import BaseModel


class Metrics(BaseModel):
    org_name: str


async def llm_metrics(
    request: Request,
    auth: Annotated[HTTPAuthorizationCredentials, Depends(clerk_auth_guard)],
) -> AsyncIterator[None]:
    token = metrics_filter.set(
        MetricsFilter(
            feature=request.url.path.removeprefix("/"),
            trace_id=str(uuid.uuid4()),
        )
    )

    yield

    metrics_filter.reset(token)


def add_as_llm_metric(metrics: Metrics) -> None:
    if not (m := metrics_filter.get()):
        return

    metrics_filter.set(replace(m, org_name=metrics.org_name))
