FROM python:3.13-slim AS builder

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/usr/local

# Install dependencies via uv sync, which respects the full workspace config
# (pytorch CPU index, opencv-python exclusion, etc.)
RUN --mount=from=ghcr.io/astral-sh/uv:0.9.6,source=/uv,target=/bin/uv \
    --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=enlaye-core,target=enlaye-core \
    --mount=type=bind,source=enlaye-document-processing/pyproject.toml,target=enlaye-document-processing/pyproject.toml \
    uv sync --frozen --no-dev --no-editable --package enlaye-document-processing


FROM python:3.13-slim

WORKDIR /app

# Install LibreOffice and Tesseract OCR with language packs
RUN apt update && apt install -y --no-install-recommends \
libreoffice-nogui \
tesseract-ocr \
tesseract-ocr-eng \
tesseract-ocr-fra \
tesseract-ocr-spa \
libtesseract-dev \
libleptonica-dev \
pkg-config \
&& rm -rf /var/lib/apt/lists/*

COPY --from=builder /usr/local/lib/python3.13/site-packages/ /usr/local/lib/python3.13/site-packages/

COPY enlaye-document-processing/ /app

ENV TESSDATA_PREFIX=/usr/share/tesseract-ocr/5/tessdata

ENTRYPOINT ["python", "main.py"]
