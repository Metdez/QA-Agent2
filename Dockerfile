FROM python:3.12-slim

WORKDIR /app

# Install Python deps, then let Playwright pull its matching Chromium + system libs.
# Doing it in this order guarantees the browser build matches the installed playwright version.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && playwright install --with-deps chromium

COPY . .

# Headless is mandatory on a server (no display). PYTHONPATH matches the local run command.
ENV PYTHONPATH=/app/src \
    QA_HEADLESS=true

# __main__.py reads $PORT (Railway injects it) and binds 0.0.0.0.
CMD ["python", "-m", "qa_agent"]
