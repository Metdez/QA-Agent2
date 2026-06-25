import time
from uuid import UUID

import jwt
import pytest

from fastapi import HTTPException

from qa_agent.auth import (
    DEFAULT_ORG_ID,
    DEMO_ORG_ID,
    current_org,
    require_user,
    verify_supabase_token,
)
from qa_agent.config import get_settings

_SECRET = "test-secret"


def _token(**over) -> str:
    claims = {"sub": "user-123", "aud": "authenticated", "exp": int(time.time()) + 3600}
    claims.update(over)
    return jwt.encode(claims, _SECRET, algorithm="HS256")


async def test_default_org_is_a_real_uuid():
    UUID(DEFAULT_ORG_ID)  # raises if not a valid uuid


async def test_current_org_returns_default():
    assert await current_org() == DEFAULT_ORG_ID


def test_verify_returns_sub_for_valid_token():
    assert verify_supabase_token(_token(), _SECRET) == "user-123"


def test_verify_rejects_bad_signature():
    assert verify_supabase_token(_token(), "wrong-secret") is None


def test_verify_rejects_expired():
    assert verify_supabase_token(_token(exp=int(time.time()) - 10), _SECRET) is None


def test_verify_none_when_no_secret():
    assert verify_supabase_token(_token(), "") is None


def test_verify_none_on_garbage():
    assert verify_supabase_token("not.a.jwt", _SECRET) is None


async def test_current_org_anonymous_without_header():
    assert await current_org(None) == DEMO_ORG_ID


async def test_current_org_anonymous_on_garbage_header():
    assert await current_org("Bearer not.a.jwt") == DEMO_ORG_ID


async def test_current_org_returns_uid_for_valid_token(monkeypatch):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", _SECRET)
    get_settings.cache_clear()
    try:
        assert await current_org(f"Bearer {_token(sub='abc')}") == "abc"
    finally:
        get_settings.cache_clear()


async def test_current_org_accepts_cookie_token(monkeypatch):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", _SECRET)
    get_settings.cache_clear()
    try:
        # No Authorization header; token arrives via the cookie (EventSource/img/iframe path).
        assert await current_org(None, _token(sub="cook")) == "cook"
    finally:
        get_settings.cache_clear()


async def test_current_org_header_takes_precedence_over_cookie(monkeypatch):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", _SECRET)
    get_settings.cache_clear()
    try:
        assert await current_org(f"Bearer {_token(sub='hdr')}", _token(sub="cook")) == "hdr"
    finally:
        get_settings.cache_clear()


async def test_current_org_cookie_garbage_is_demo():
    assert await current_org(None, "not.a.jwt") == DEMO_ORG_ID


async def test_current_org_no_header_no_cookie_is_demo():
    assert await current_org(None, None) == DEMO_ORG_ID


async def test_require_user_blocks_demo():
    with pytest.raises(HTTPException) as e:
        await require_user(DEMO_ORG_ID)
    assert e.value.status_code == 401


async def test_require_user_passes_uid():
    assert await require_user("abc") == "abc"
