"""Simple Clerk authentication for FastAPI."""

from config import settings
from fastapi_clerk_auth import ClerkConfig, ClerkHTTPBearer

clerk_config = ClerkConfig(jwks_url=settings.clerk_jwks_url, auto_error=True)
clerk_auth_guard = ClerkHTTPBearer(config=clerk_config)
