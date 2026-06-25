FROM mcr.microsoft.com/playwright/python:v1.60.0-noble

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && playwright install chromium

COPY src ./src
COPY supabase ./supabase

ENV PYTHONPATH=/app/src \
    QA_HEADLESS=true

CMD ["python", "-m", "qa_agent"]
