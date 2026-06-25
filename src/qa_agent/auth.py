"""Auth seam. A request maps to a tenant (org). With a valid Supabase bearer
token, the tenant is the user's auth uid; otherwise it falls back to the public
demo tenant. `require_user` gates authed-only routes.

Endpoint signatures do not change — they already Depends(current_org)."""

import jwt
from fastapi import Depends, Header, HTTPException

from qa_agent.config import get_settings

# Repurposed: the old fixed default org is now the shared public demo tenant.
DEFAULT_ORG_ID = "00000000-0000-0000-0000-000000000001"
DEMO_ORG_ID = DEFAULT_ORG_ID


def verify_supabase_token(token: str, secret: str) -> str | None:
    """Return the Supabase user id (`sub`) for a valid HS256 access token, else None.
    Returns None on missing secret, bad signature, expiry, or any malformed token."""
    if not secret:
        return None
    try:
        claims = jwt.decode(token, secret, algorithms=["HS256"], audience="authenticated")
    except jwt.PyJWTError:
        return None
    sub = claims.get("sub")
    return sub if isinstance(sub, str) and sub else None


async def current_org(authorization: str | None = Header(default=None)) -> str:
    """FastAPI dependency. Verified bearer token -> the user's uid; otherwise the
    demo tenant. Called with no args (tests) -> demo tenant."""
    # `authorization` is a str under FastAPI DI, but a Header() sentinel on a bare
    # no-arg call (tests) — isinstance guards both paths to the demo fallback.
    if isinstance(authorization, str) and authorization.lower().startswith("bearer "):
        uid = verify_supabase_token(authorization[7:].strip(), get_settings().supabase_jwt_secret)
        if uid:
            return uid
    return DEMO_ORG_ID


async def require_user(org: str = Depends(current_org)) -> str:
    """Dependency for authed-only routes. 401 for anonymous (demo) requests."""
    if org == DEMO_ORG_ID:
        raise HTTPException(status_code=401, detail="login required")
    return org
