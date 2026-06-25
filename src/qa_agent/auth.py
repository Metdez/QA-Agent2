"""Auth seam. A request maps to a tenant (org). With a valid Supabase bearer
token, the tenant is the user's auth uid; otherwise it falls back to the public
demo tenant. `require_user` gates authed-only routes.

Endpoint signatures do not change — they already Depends(current_org)."""

from functools import lru_cache

import jwt
from fastapi import Cookie, Depends, Header, HTTPException
from jwt import PyJWKClient

from qa_agent.config import get_settings

# Repurposed: the old fixed default org is now the shared public demo tenant.
DEFAULT_ORG_ID = "00000000-0000-0000-0000-000000000001"
DEMO_ORG_ID = DEFAULT_ORG_ID


@lru_cache(maxsize=4)
def _jwk_client(jwks_url: str) -> PyJWKClient:
    # PyJWKClient fetches + caches the JWKS internally; lru_cache keeps one client per URL.
    return PyJWKClient(jwks_url)


def verify_supabase_token(
    token: str, supabase_url: str, *, jwk_client: "PyJWKClient | None" = None
) -> str | None:
    """Return the Supabase user id (`sub`) for a valid ES256 access token, else None.

    Verifies the asymmetric signature against the project's JWKS
    (`{supabase_url}/auth/v1/.well-known/jwks.json`). Fail-closed: returns None on
    missing config, JWKS/network error, bad signature, expiry, wrong audience, or any
    malformed token. (Broad except is deliberate — any failure must degrade to demo,
    never raise into the request.)"""
    if jwk_client is None:
        if not supabase_url:
            return None
        jwk_client = _jwk_client(f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json")
    try:
        signing_key = jwk_client.get_signing_key_from_jwt(token)
        claims = jwt.decode(token, signing_key.key, algorithms=["ES256"], audience="authenticated")
    except Exception:
        return None
    sub = claims.get("sub")
    return sub if isinstance(sub, str) and sub else None


async def current_org(
    authorization: str | None = Header(default=None),
    access_token: str | None = Cookie(default=None),
) -> str:
    """FastAPI dependency. Verified Supabase token -> the user's uid; otherwise the
    demo tenant. The token may arrive in the Authorization header (fetch/XHR) OR an
    `access_token` cookie — the cookie path exists because browser-native GET loads
    (EventSource for /events, <img> for /live, iframe for /report) cannot send an
    Authorization header. Header takes precedence. Called with no args (tests) ->
    demo tenant."""
    # Under FastAPI DI these resolve to str|None; on a bare no-arg call (tests) they
    # are Header()/Cookie() sentinels — isinstance guards both to the demo fallback.
    token: str | None = None
    if isinstance(authorization, str) and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    elif isinstance(access_token, str) and access_token:
        token = access_token
    if token:
        uid = verify_supabase_token(token, get_settings().supabase_url)
        if uid:
            return uid
    return DEMO_ORG_ID


async def require_user(org: str = Depends(current_org)) -> str:
    """Dependency for authed-only routes. 401 for anonymous (demo) requests."""
    if org == DEMO_ORG_ID:
        raise HTTPException(status_code=401, detail="login required")
    return org
