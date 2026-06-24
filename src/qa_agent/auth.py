"""Auth seam. Today every request maps to a single default org; no login.

When Supabase Auth lands, replace `current_org`'s body with JWT verification that
reads org_id from the token claims. Endpoint signatures do not change."""

DEFAULT_ORG_ID = "00000000-0000-0000-0000-000000000001"


async def current_org() -> str:
    """FastAPI dependency. Returns the tenant for this request."""
    return DEFAULT_ORG_ID
