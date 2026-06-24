import logging

from auth import clerk_auth_guard
from chat import router as chat_router
from config import AppEnv, settings
from fastapi import Depends, FastAPI
from fieldapps import router as fieldapps_router
from legacy import router as legacy_router
from metrics import llm_metrics
from rag import router as rag_router

logging.basicConfig()
logging.getLogger("enlaye_core").setLevel(logging.INFO)

app = FastAPI(
    title="Enlaye AI API",
    docs_url="/docs" if settings.app_env == AppEnv.DEVELOPMENT else None,
    openapi_url="/openapi.json" if settings.app_env == AppEnv.DEVELOPMENT else None,
    redoc_url=None,
    dependencies=[Depends(clerk_auth_guard), Depends(llm_metrics)],
)

# Add CORS middleware
if settings.allow_origin:
    from fastapi.middleware.cors import CORSMiddleware

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.allow_origin],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(legacy_router, prefix="/legacy")
app.include_router(fieldapps_router, prefix="/fieldapps")
app.include_router(rag_router, prefix="/rag")
app.include_router(chat_router, prefix="/chat")
