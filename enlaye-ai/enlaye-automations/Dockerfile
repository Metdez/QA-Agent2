FROM python:3.13-slim AS builder

ENV UV_COMPILE_BYTECODE=1 \
    UV_NO_INSTALLER_METADATA=1 \
    UV_LINK_MODE=copy

# Bundle the dependencies
RUN --mount=from=ghcr.io/astral-sh/uv:0.9.6,source=/uv,target=/bin/uv \
    --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=enlaye-automations/pyproject.toml,target=pyproject.toml \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=enlaye-core,target=enlaye-core \
    uv export --frozen --no-dev --no-editable -o requirements.txt && \
    uv pip install -r requirements.txt --target /app


FROM python:3.13-slim

WORKDIR /app

COPY --from=builder /app /app

COPY enlaye-automations/ /app

ENTRYPOINT ["python", "project-risk-analysis.py"]
