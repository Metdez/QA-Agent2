from uuid import UUID

from qa_agent.auth import DEFAULT_ORG_ID, current_org


async def test_default_org_is_a_real_uuid():
    UUID(DEFAULT_ORG_ID)  # raises if not a valid uuid


async def test_current_org_returns_default():
    assert await current_org() == DEFAULT_ORG_ID
